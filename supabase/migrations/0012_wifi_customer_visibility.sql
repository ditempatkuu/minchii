-- =====================================================================
-- 0012 — Wi-Fi outlet: masa berlaku rentang (default 30 hari) + tampil ke pemesan
--
-- Perubahan aturan: sebelumnya password Wi-Fi TIDAK PERNAH tampil di sisi pelanggan.
-- Sekarang admin boleh MENCENTANG per password ("Tampilkan ke pelanggan"). Password hanya
-- tampil jika SEMUA syarat ini terpenuhi:
--   1. admin mencentang show_to_customers pada password itu,
--   2. password aktif dan hari ini berada dalam masa berlakunya,
--   3. pelanggan membuka pesanannya sendiri (kode pesanan + 4 digit akhir WhatsApp),
--   4. pesanan itu PICKUP dan sudah diterima/dibayar (bukan menunggu konfirmasi/pembayaran,
--      bukan dibatalkan), dan antreannya di outlet tersebut belum dibatalkan.
-- Password tidak pernah ada di halaman publik, daftar outlet, atau katalog.
-- Brand Pass (brand_passes) dan data Brand Info tetap internal admin.
--
-- Kolom baru:
--   valid_until        tanggal terakhir berlaku (default = valid_date untuk data lama)
--   show_to_customers  default false (aman); form admin mencentangnya untuk Kopi Kenangan
-- Aman dijalankan ulang.
-- =====================================================================

alter table public.wifi_passwords add column if not exists valid_until date;
alter table public.wifi_passwords add column if not exists show_to_customers boolean not null default false;
update public.wifi_passwords set valid_until = valid_date where valid_until is null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wifi_range_ck') then
    alter table public.wifi_passwords add constraint wifi_range_ck check (valid_until is null or valid_until >= valid_date);
  end if;
end $$;

-- Rentang aktif untuk satu outlet tidak boleh tumpang tindih (tidak tertukar)
create or replace function public.trg_wifi_range_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.valid_until is null then new.valid_until := new.valid_date; end if;
  if new.is_active and exists (
    select 1 from public.wifi_passwords w
    where w.outlet_id = new.outlet_id and w.is_active and w.id is distinct from new.id
      and daterange(w.valid_date, coalesce(w.valid_until, w.valid_date), '[]') && daterange(new.valid_date, new.valid_until, '[]')
  ) then
    raise exception 'Sudah ada password Wi-Fi aktif yang tumpang tindih tanggalnya untuk outlet ini' using errcode = '23505';
  end if;
  return new;
end $$;
drop trigger if exists wifi_range_guard on public.wifi_passwords;
create trigger wifi_range_guard before insert or update on public.wifi_passwords
  for each row execute function public.trg_wifi_range_guard();

-- Nonaktifkan yang kedaluwarsa memakai tanggal akhir rentang
create or replace function public.deactivate_expired_secrets() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare a int; b int; c int; d date := public.local_today();
begin
  if not public.has_secret_access() then raise exception 'Akses ditolak' using errcode = '42501'; end if;
  update public.wifi_passwords set is_active = false where is_active and coalesce(valid_until, valid_date) < d; get diagnostics a = row_count;
  update public.brand_passes set is_active = false where is_active and valid_until < d; get diagnostics b = row_count;
  update public.brand_information set is_active = false where is_active and valid_until < d; get diagnostics c = row_count;
  return jsonb_build_object('wifi', a, 'passes', b, 'info', c);
end $$;

-- Internal: password Wi-Fi yang boleh dilihat pemesan untuk satu outlet (atau null)
create or replace function public._customer_wifi(p_outlet uuid, p_order uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ssid', w.ssid, 'password', w.password, 'valid_until', coalesce(w.valid_until, w.valid_date))
  from public.wifi_passwords w
  join public.orders o on o.id = p_order
  where w.outlet_id = p_outlet and w.is_active and w.show_to_customers
    and public.local_today() between w.valid_date and coalesce(w.valid_until, w.valid_date)
    and o.fulfillment = 'pickup'
    and o.status in ('pesanan_diterima','sedang_diproses','siap_diambil','selesai')
  order by w.valid_date desc
  limit 1
$$;
revoke all on function public._customer_wifi(uuid, uuid) from public, anon, authenticated;

-- Halaman pesanan pelanggan: sisipkan 'wifi' per sub-pesanan (hanya bila memenuhi syarat di atas)
create or replace function public.get_order_public_v2(p_code text, p_wa_last4 text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid; v jsonb;
begin
  if coalesce(p_wa_last4,'') !~ '^[0-9]{4}$' then return null; end if;
  select id into v_id from public.orders where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = p_wa_last4;
  if v_id is null then return null; end if;
  v := public._order_payload_v2(v_id, false);
  return jsonb_set(v, '{suborders}', coalesce((
    select jsonb_agg(
      case when coalesce(s->'queue'->>'status', '') <> 'cancelled' and public._customer_wifi((s->>'outlet_id')::uuid, v_id) is not null
           then s || jsonb_build_object('wifi', public._customer_wifi((s->>'outlet_id')::uuid, v_id)) else s end
      order by ord)
    from jsonb_array_elements(v->'suborders') with ordinality t(s, ord)), '[]'::jsonb));
end $$;
