-- =====================================================================
-- MINCHII — 0008 RLS & hak akses untuk tabel platform
-- Data publik: outlet aktif, harga/menu per outlet, area & biaya kirim, aturan biaya, papan antrean.
-- Data internal: pesanan, alamat, pembayaran, notifikasi, log, Brand Information, pass, Wi-Fi.
-- =====================================================================

alter table public.outlets              enable row level security;
alter table public.outlet_products      enable row level security;
alter table public.shipping_fees        enable row level security;
alter table public.fee_rules            enable row level security;
alter table public.delivery_addresses   enable row level security;
alter table public.order_outlets        enable row level security;
alter table public.order_queue_counters enable row level security;
alter table public.order_queues         enable row level security;
alter table public.order_queue_events   enable row level security;
alter table public.payment_events       enable row level security;
alter table public.notifications        enable row level security;
alter table public.brand_information    enable row level security;
alter table public.brand_passes         enable row level security;
alter table public.wifi_passwords       enable row level security;
alter table public.admin_activity_logs  enable row level security;

do $$ declare r record; begin
  for r in select tablename, policyname from pg_policies where schemaname = 'public' and tablename in
    ('outlets','outlet_products','shipping_fees','fee_rules','delivery_addresses','order_outlets','order_queue_counters','order_queues',
     'order_queue_events','payment_events','notifications','brand_information','brand_passes','wifi_passwords','admin_activity_logs') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Publik baca (katalog), admin kelola
create policy outlets_read on public.outlets for select using (is_active or public.is_admin());
create policy outlets_write on public.outlets for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));
create policy outlet_products_read on public.outlet_products for select using (true);
create policy outlet_products_write on public.outlet_products for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));
create policy shipping_read on public.shipping_fees for select using (is_active or public.is_admin());
create policy shipping_write on public.shipping_fees for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));
create policy fee_rules_read on public.fee_rules for select using (is_active or public.is_admin());
create policy fee_rules_write on public.fee_rules for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- Papan antrean publik (nomor & status saja, tanpa data pribadi)
create policy order_queues_read on public.order_queues for select using (true);

-- Internal admin
create policy delivery_admin_read on public.delivery_addresses for select to authenticated using (public.is_admin());
create policy order_outlets_admin_read on public.order_outlets for select to authenticated using (public.is_admin());
create policy queue_events_admin_read on public.order_queue_events for select to authenticated using (public.is_admin());
create policy payment_events_admin_read on public.payment_events for select to authenticated using (public.is_admin());
create policy notifications_admin_read on public.notifications for select to authenticated using (public.is_admin());
create policy notifications_admin_update on public.notifications for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Sensitif: hanya owner / admin dengan izin "lihat data sensitif"
create policy brand_info_secret on public.brand_information for all to authenticated using (public.has_secret_access()) with check (public.has_secret_access());
create policy brand_passes_secret on public.brand_passes for all to authenticated using (public.has_secret_access()) with check (public.has_secret_access());
create policy wifi_secret on public.wifi_passwords for all to authenticated using (public.has_secret_access()) with check (public.has_secret_access());
create policy logs_read on public.admin_activity_logs for select to authenticated
  using (public.is_admin('admin') and (not is_sensitive or public.has_secret_access()));

-- Hak tabel
revoke all on public.delivery_addresses, public.order_outlets, public.order_queue_counters, public.order_queue_events,
  public.payment_events, public.notifications, public.brand_information, public.brand_passes, public.wifi_passwords,
  public.admin_activity_logs from anon;
revoke insert, update, delete on public.delivery_addresses, public.order_outlets, public.order_queue_counters, public.order_queues,
  public.order_queue_events, public.payment_events, public.admin_activity_logs from anon, authenticated;
revoke insert, delete on public.notifications from authenticated;
revoke all on public.customers, public.admin_users from anon;

-- Fungsi: cabut semua dulu (termasuk dari authenticated), lalu beri izin satu per satu.
-- Fungsi internal (_mark_order_paid, _price_items_v2, _notify, gateway_*, dst.) tidak bisa dipanggil dari browser.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.store_status(), public.queue_overview(), public.get_brand_catalog(text), public.get_product_detail(uuid),
  public.popular_products(int), public.quote_order(jsonb, text), public.get_order_public(text, text), public.customer_mark_paid(text, text),
  public.is_admin(public.admin_role), public.role_rank(public.admin_role), public.normalize_wa(text), public.local_now(), public.local_today(),
  public.has_secret_access(), public._hours_open(jsonb),
  public.get_brand_outlets(text), public.get_outlet_catalog(uuid), public.get_product_detail_v2(uuid, uuid),
  public.search_catalog(text), public.home_categories(), public.quote_v2(jsonb, text, text, text, text),
  public.create_order_v2(jsonb, jsonb, text, jsonb, jsonb, text, text, text),
  public.get_order_public_v2(text, text), public.customer_mark_wa_sent(text, text)
to anon, authenticated;
-- Checkout lama (tanpa outlet) tidak lagi dibuka untuk publik; fungsinya tetap ada untuk data lama.
revoke execute on function public.create_order(text, text, jsonb, uuid, text, text, timestamptz, text, text) from anon, authenticated;

grant execute on function
  public.my_admin_profile(), public.require_admin(public.admin_role),
  public.admin_confirm_payment(uuid, text), public.admin_reject_payment(uuid, text), public.admin_set_order_status(uuid, public.order_status, text),
  public.admin_cancel_order(uuid, text), public.admin_set_queue_status(uuid, public.queue_status), public.admin_call_next(uuid),
  public.admin_set_brand_queue(uuid, boolean, int, int, boolean), public.admin_get_order(uuid), public.admin_set_payment_proof(uuid, text),
  public.admin_overview(int), public.admin_leaderboard(date, date), public.owner_set_admin(text, public.admin_role, boolean, text),
  public.owner_list_admins(),
  public.admin_get_order_v2(uuid), public.admin_confirm_order(uuid, text), public.admin_mark_paid(uuid, text),
  public.admin_payment_failed(uuid, text), public.admin_set_queue_state(uuid, public.queue_state, text),
  public.admin_set_order_status_v2(uuid, public.order_status, text), public.admin_cancel_order_v2(uuid, text),
  public.admin_queue_list(date, uuid, uuid, text, text, boolean), public.admin_queue_history(uuid),
  public.admin_overview_v2(date, date, uuid), public.admin_financial_report(date, date, uuid),
  public.admin_customers(text), public.admin_customer_orders(uuid), public.deactivate_expired_secrets(),
  public.owner_set_admin_v2(text, public.admin_role, boolean, text, boolean), public.expire_stale_payments()
to authenticated;

-- Server (API route dengan service role key): pembayaran & WhatsApp
grant execute on function
  public.gateway_payment_context(text, text), public.gateway_attach(uuid, text, text, text, timestamptz),
  public.gateway_apply(text, text, text, text, numeric, jsonb), public.expire_stale_payments(),
  public.notifications_claim_wa(int), public.notifications_mark_wa(uuid, boolean, text)
to service_role;

-- Realtime
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['outlets','order_queues','notifications','order_outlets'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
