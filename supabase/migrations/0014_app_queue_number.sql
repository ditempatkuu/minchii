-- 0014: Nomor antrean dari aplikasi brand/outlet, diketik manual oleh admin.
-- Nomor antrean MINCHII (queue_number) tetap otomatis & unik; nomor aplikasi hanya catatan yang diisi admin
-- setelah admin memesan lewat aplikasi outlet, lalu tampil di halaman pesanan pelanggan.
alter table public.order_queues add column if not exists app_queue_number text;
alter table public.order_queues drop constraint if exists order_queues_app_queue_number_chk;
alter table public.order_queues add constraint order_queues_app_queue_number_chk
  check (app_queue_number is null or (char_length(app_queue_number) between 1 and 20 and app_queue_number !~ '[<>]'));

create or replace function public.admin_set_app_queue_number(p_queue_id uuid, p_number text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare q public.order_queues; v text := nullif(regexp_replace(btrim(coalesce(p_number, '')), '\s+', ' ', 'g'), '');
begin
  perform public.require_admin('staff');
  select * into q from public.order_queues where id = p_queue_id for update;
  if not found then raise exception 'Antrean tidak ditemukan'; end if;
  if q.status = 'cancelled' then raise exception 'Antrean sudah dibatalkan'; end if;
  if v is not null and (char_length(v) > 20 or v ~ '[<>]') then raise exception 'Nomor antrean aplikasi maksimal 20 karakter'; end if;
  if q.app_queue_number is not distinct from v then return; end if;
  update public.order_queues set app_queue_number = v where id = q.id;
  insert into public.order_queue_events(queue_id, from_status, to_status, actor, note)
    values (q.id, q.status, q.status, auth.uid(), case when v is null then 'Nomor antrean aplikasi dihapus' else 'Nomor antrean aplikasi: ' || v end);
end $$;
revoke all on function public.admin_set_app_queue_number(uuid, text) from public, anon;
grant execute on function public.admin_set_app_queue_number(uuid, text) to authenticated;

create or replace function public._overlay_app_queue(v jsonb) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when v is null then null else jsonb_set(v, '{suborders}', coalesce((
    select jsonb_agg(
      case when jsonb_typeof(s->'queue') = 'object' and s->'queue'->>'id' is not null
           then jsonb_set(s, '{queue}', (s->'queue') || jsonb_build_object('app_queue_number',
                  (select qq.app_queue_number from public.order_queues qq where qq.id = (s->'queue'->>'id')::uuid)))
           else s end order by ord)
    from jsonb_array_elements(v->'suborders') with ordinality t(s, ord)), '[]'::jsonb)) end
$$;
revoke all on function public._overlay_app_queue(jsonb) from public, anon, authenticated;

create or replace function public.get_order_public_v2(p_code text, p_wa_last4 text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid; v jsonb;
begin
  if coalesce(p_wa_last4,'') !~ '^[0-9]{4}$' then return null; end if;
  select id into v_id from public.orders where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = p_wa_last4;
  if v_id is null then return null; end if;
  v := public._order_payload_v2(v_id, false);
  v := jsonb_set(v, '{suborders}', coalesce((
    select jsonb_agg(
      case when coalesce(s->'queue'->>'status', '') <> 'cancelled' and public._customer_wifi((s->>'outlet_id')::uuid, v_id) is not null
           then s || jsonb_build_object('wifi', public._customer_wifi((s->>'outlet_id')::uuid, v_id)) else s end
      order by ord)
    from jsonb_array_elements(v->'suborders') with ordinality t(s, ord)), '[]'::jsonb));
  v := public._overlay_app_queue(v);
  -- Nomor antrean baru tampil setelah pembayaran dikonfirmasi admin: sebelum lunas, nomor & estimasi disembunyikan dari pelanggan
  if coalesce(v->'payment'->>'status', '') <> 'paid' then
    v := jsonb_set(v, '{suborders}', coalesce((
      select jsonb_agg(
        case when jsonb_typeof(s->'queue') = 'object'
             then jsonb_set(s, '{queue}', jsonb_build_object('id', s->'queue'->'id', 'queue_date', s->'queue'->'queue_date', 'status', s->'queue'->'status',
                    'queue_number', '', 'app_queue_number', null, 'ahead', 0, 'estimate_minutes', 0, 'hidden', true))
             else s end order by ord)
      from jsonb_array_elements(v->'suborders') with ordinality t(s, ord)), '[]'::jsonb));
  end if;
  return v;
end $$;

create or replace function public.admin_get_order_v2(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin perform public.require_admin('staff'); return public._overlay_app_queue(public._order_payload_v2(p_order_id, true)); end $$;

create or replace function public.admin_app_queue_numbers(p_ids uuid[]) returns table(id uuid, app_queue_number text)
language plpgsql stable security definer set search_path = public as $$
begin perform public.require_admin('staff'); return query select q.id, q.app_queue_number from public.order_queues q where q.id = any(p_ids); end $$;
revoke all on function public.admin_app_queue_numbers(uuid[]) from public, anon;
grant execute on function public.admin_app_queue_numbers(uuid[]) to authenticated;

-- Semua pembayaran lewat WhatsApp & dikonfirmasi admin: pembayaran online dimatikan (fungsi gateway tetap ada namun tidak dapat dipilih customer)
alter table public.store_settings alter column online_payment_enabled set default false;
update public.store_settings set online_payment_enabled = false;
