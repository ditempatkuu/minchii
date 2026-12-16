-- =====================================================================
-- minchii! coffe — 0003 Row Level Security, hak akses, realtime
-- Prinsip:
--   * Pelanggan (anon) hanya bisa MEMBACA katalog aktif, pengaturan toko,
--     promo publik, dan papan antrean (tanpa data pribadi).
--   * Data pesanan/pelanggan hanya bisa dibaca admin. Pelanggan melihat
--     pesanannya lewat RPC get_order_public (nomor order + 4 digit WA).
--   * Semua penulisan pesanan/pembayaran/antrean lewat RPC security definer.
-- =====================================================================

alter table public.admins            enable row level security;
alter table public.users             enable row level security;
alter table public.brands            enable row level security;
alter table public.product_categories enable row level security;
alter table public.products          enable row level security;
alter table public.variant_groups    enable row level security;
alter table public.product_variants  enable row level security;
alter table public.pickup_locations  enable row level security;
alter table public.promotions        enable row level security;
alter table public.store_settings    enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.payments          enable row level security;
alter table public.queues            enable row level security;
alter table public.queue_counters    enable row level security;
alter table public.price_history     enable row level security;
alter table public.order_events      enable row level security;

-- Hapus policy lama (agar file bisa dijalankan ulang)
do $$ declare r record; begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ---------- Katalog: publik baca yang aktif, admin kelola ----------
create policy brands_public_read on public.brands for select using (is_active or public.is_admin());
create policy brands_admin_write on public.brands for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

create policy categories_public_read on public.product_categories for select
  using (exists (select 1 from public.brands b where b.id = brand_id and (b.is_active or public.is_admin())));
create policy categories_admin_write on public.product_categories for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

create policy products_public_read on public.products for select
  using ((is_active and exists (select 1 from public.brands b where b.id = brand_id and b.is_active)) or public.is_admin());
create policy products_admin_write on public.products for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

create policy vgroups_public_read on public.variant_groups for select using (is_active or public.is_admin());
create policy vgroups_admin_write on public.variant_groups for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

create policy variants_public_read on public.product_variants for select using (is_active or public.is_admin());
create policy variants_admin_write on public.product_variants for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

create policy pickup_public_read on public.pickup_locations for select using (is_active or public.is_admin());
create policy pickup_admin_write on public.pickup_locations for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- Promo: publik hanya melihat promo aktif yang ditandai tampil di beranda
create policy promos_public_read on public.promotions for select
  using ((is_active and show_on_home and (starts_at is null or now() >= starts_at) and (ends_at is null or now() <= ends_at))
         or public.is_admin());
create policy promos_admin_write on public.promotions for all to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- Pengaturan toko: publik baca, admin ubah
create policy settings_public_read on public.store_settings for select using (true);
create policy settings_admin_update on public.store_settings for update to authenticated
  using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- ---------- Data operasional: admin saja ----------
create policy admins_read on public.admins for select to authenticated
  using (user_id = auth.uid() or public.is_admin('admin'));
create policy admins_owner_write on public.admins for all to authenticated
  using (public.is_admin('owner')) with check (public.is_admin('owner'));

create policy users_admin_read on public.users for select to authenticated using (public.is_admin());
create policy orders_admin_read on public.orders for select to authenticated using (public.is_admin());
create policy order_items_admin_read on public.order_items for select to authenticated using (public.is_admin());
create policy payments_admin_read on public.payments for select to authenticated using (public.is_admin());
create policy events_admin_read on public.order_events for select to authenticated using (public.is_admin());
create policy price_history_admin_read on public.price_history for select to authenticated using (public.is_admin());

-- Antrean: papan antrean publik (tidak berisi data pribadi)
create policy queues_public_read on public.queues for select using (true);

-- queue_counters: tanpa policy = tidak bisa diakses langsung.

-- ---------- Hak akses tabel ----------
-- Tabel berisi data pribadi: cabut hak tulis langsung dari anon/authenticated.
revoke insert, update, delete on public.users, public.orders, public.order_items, public.payments,
  public.queues, public.queue_counters, public.order_events, public.price_history from anon, authenticated;
revoke all on public.users, public.orders, public.order_items, public.payments,
  public.order_events, public.price_history, public.queue_counters, public.admins from anon;
-- Kolom sensitif store_settings tidak ada; tabel lain dilindungi RLS.

-- ---------- Hak eksekusi fungsi ----------
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.store_status(),
  public.queue_overview(),
  public.get_brand_catalog(text),
  public.get_product_detail(uuid),
  public.popular_products(int),
  public.quote_order(jsonb, text),
  public.create_order(text, text, jsonb, uuid, text, text, timestamptz, text, text),
  public.get_order_public(text, text),
  public.customer_mark_paid(text, text),
  public.is_admin(public.admin_role),
  public.role_rank(public.admin_role),
  public.normalize_wa(text),
  public.local_now(),
  public.local_today()
to anon, authenticated;

grant execute on function
  public.my_admin_profile(),
  public.require_admin(public.admin_role),
  public.admin_confirm_payment(uuid, text),
  public.admin_reject_payment(uuid, text),
  public.admin_set_order_status(uuid, public.order_status, text),
  public.admin_cancel_order(uuid, text),
  public.admin_set_queue_status(uuid, public.queue_status),
  public.admin_call_next(uuid),
  public.admin_set_brand_queue(uuid, boolean, int, int, boolean),
  public.admin_get_order(uuid),
  public.admin_set_payment_proof(uuid, text),
  public.admin_overview(int),
  public.admin_leaderboard(date, date),
  public.owner_set_admin(text, public.admin_role, boolean, text),
  public.owner_list_admins()
to authenticated;

-- Fungsi internal (_price_items, _eval_promo, _order_payload, _new_order_code,
-- _sync_order_from_queues, fungsi trigger) sengaja tidak diberikan ke anon/authenticated.

-- ---------- Realtime ----------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['orders','queues','brands','products','store_settings','promotions','payments'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                     and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
