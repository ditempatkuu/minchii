-- =====================================================================
-- MINCHII — 0006 tabel platform (outlet, delivery, biaya, sub-pesanan,
-- antrean per outlet, pembayaran online, notifikasi, brand information,
-- pass, Wi-Fi harian, log aktivitas admin).
-- Aditif: tabel lama (pickup_locations, queues, dsb.) TETAP ada sebagai legacy.
-- =====================================================================

-- ---------- Admin: izin data sensitif ----------
alter table public.admins add column if not exists can_view_secrets boolean not null default false;

-- ---------- Outlet ----------
create table if not exists public.outlets (
  id                    uuid primary key default gen_random_uuid(),
  brand_id              uuid not null references public.brands(id) on delete cascade,
  name                  text not null check (char_length(name) between 2 and 100),
  province              text not null check (char_length(province) between 2 and 60),
  city                  text not null check (char_length(city) between 2 and 60),
  district              text,
  address               text not null check (char_length(address) between 5 and 300),
  latitude              numeric(9,6) check (latitude between -11 and 7),
  longitude             numeric(9,6) check (longitude between 94 and 142),
  maps_url              text,
  phone                 text,
  operating_hours       jsonb not null default '{}'::jsonb,
  info                  text,                -- info publik tambahan outlet
  is_active             boolean not null default true,
  accepts_pickup        boolean not null default true,
  accepts_delivery      boolean not null default false,
  queue_paused          boolean not null default false,
  base_wait_minutes     int not null default 10 check (base_wait_minutes between 0 and 600),
  avg_minutes_per_order int not null default 5 check (avg_minutes_per_order between 0 and 120),
  sort_order            int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists outlets_brand_idx on public.outlets(brand_id, is_active);
create index if not exists outlets_city_idx on public.outlets(lower(city));

-- Menu & harga per outlet (tanpa baris = ikut harga & status produk utama)
create table if not exists public.outlet_products (
  outlet_id    uuid not null references public.outlets(id) on delete cascade,
  product_id   uuid not null references public.products(id) on delete cascade,
  price        int check (price is null or (price >= 0 and price <= 10000000)),
  is_available boolean not null default true,
  updated_at   timestamptz not null default now(),
  primary key (outlet_id, product_id)
);

-- Jangkauan & biaya pengiriman per outlet (kota, opsional kecamatan)
create table if not exists public.shipping_fees (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id) on delete cascade,
  city        text not null,
  district    text,                       -- NULL = semua kecamatan di kota tsb
  fee         int not null check (fee between 0 and 1000000),
  eta_minutes int check (eta_minutes is null or eta_minutes between 1 and 600),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index if not exists shipping_fees_area_uq
  on public.shipping_fees(outlet_id, lower(city), coalesce(lower(district), ''));

-- Aturan biaya jasa (paling spesifik menang: outlet > brand > umum; metode spesifik > semua)
create table if not exists public.fee_rules (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null default 'Aturan biaya',
  brand_id            uuid references public.brands(id) on delete cascade,
  outlet_id           uuid references public.outlets(id) on delete cascade,
  fulfillment         public.fulfillment_type,
  service_fee_flat    int not null default 0 check (service_fee_flat between 0 and 1000000),
  service_fee_per_cup int not null default 0 check (service_fee_per_cup between 0 and 100000),
  extra_fee           int not null default 0 check (extra_fee between 0 and 1000000),
  extra_fee_label     text,
  min_transaction     int not null default 0 check (min_transaction >= 0),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now()
);

-- ---------- Pesanan: kolom baru (pesanan induk = satu checkout) ----------
alter table public.orders add column if not exists is_v2 boolean not null default false;
alter table public.orders add column if not exists fulfillment public.fulfillment_type not null default 'pickup';
alter table public.orders add column if not exists payment_channel public.pay_channel not null default 'whatsapp';
alter table public.orders add column if not exists delivery_fee int not null default 0 check (delivery_fee >= 0);
alter table public.orders add column if not exists extra_fee int not null default 0 check (extra_fee >= 0);
alter table public.orders add column if not exists customer_location text;   -- lokasi customer (bebas), BUKAN tujuan kirim
alter table public.orders add column if not exists wa_sent_at timestamptz;
alter table public.orders add column if not exists confirmed_at timestamptz;
alter table public.orders alter column pickup_method drop not null;

-- Alamat tujuan pengiriman (terpisah dari lokasi customer & lokasi outlet)
create table if not exists public.delivery_addresses (
  id                 uuid primary key default gen_random_uuid(),
  order_id           uuid not null unique references public.orders(id) on delete cascade,
  recipient_name     text not null,
  recipient_whatsapp text not null,
  address            text not null,
  city               text not null,
  district           text,
  notes              text,
  latitude           numeric(9,6),
  longitude          numeric(9,6),
  created_at         timestamptz not null default now()
);

-- Sub-pesanan per outlet
create table if not exists public.order_outlets (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  outlet_id    uuid not null references public.outlets(id),
  brand_id     uuid not null references public.brands(id),
  sub_code     text not null unique,
  outlet_snapshot jsonb not null,
  subtotal     int not null default 0,
  service_fee  int not null default 0,
  extra_fee    int not null default 0,
  delivery_fee int not null default 0,
  discount     int not null default 0,
  total        int not null default 0,
  eta_minutes  int,
  pickup_type  text check (pickup_type in ('now','scheduled')),
  pickup_time  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists order_outlets_order_idx on public.order_outlets(order_id);
create index if not exists order_outlets_outlet_idx on public.order_outlets(outlet_id);

alter table public.order_items add column if not exists order_outlet_id uuid references public.order_outlets(id) on delete cascade;
alter table public.order_items add column if not exists outlet_id uuid references public.outlets(id) on delete set null;

-- ---------- Antrean per outlet & tanggal operasional ----------
create table if not exists public.order_queue_counters (
  outlet_id  uuid not null references public.outlets(id) on delete cascade,
  queue_date date not null,
  last_seq   int not null default 0,
  primary key (outlet_id, queue_date)
);

create table if not exists public.order_queues (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  order_outlet_id uuid not null unique references public.order_outlets(id) on delete cascade,
  outlet_id       uuid not null references public.outlets(id),
  brand_id        uuid not null references public.brands(id),
  queue_date      date not null,
  seq             int not null,
  queue_number    text not null,            -- "#001" (BERBEDA dari nomor order)
  status          public.queue_state not null default 'waiting',
  confirmed_at    timestamptz,
  processing_at   timestamptz,
  ready_at        timestamptz,
  completed_at    timestamptz,
  cancelled_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (outlet_id, queue_date, seq)
);
create index if not exists order_queues_lookup_idx on public.order_queues(queue_date, outlet_id, status);

create table if not exists public.order_queue_events (
  id          bigint generated always as identity primary key,
  queue_id    uuid not null references public.order_queues(id) on delete cascade,
  from_status public.queue_state,
  to_status   public.queue_state not null,
  actor       uuid references auth.users(id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);

-- ---------- Pembayaran ----------
alter table public.payments add column if not exists channel public.pay_channel not null default 'whatsapp';
alter table public.payments add column if not exists gateway_order_id text unique;
alter table public.payments add column if not exists snap_token text;
alter table public.payments add column if not exists redirect_url text;
alter table public.payments add column if not exists payment_type text;
alter table public.payments add column if not exists attempts int not null default 0;
alter table public.payments add column if not exists expires_at timestamptz;
alter table public.payments add column if not exists paid_at timestamptz;
alter table public.payments add column if not exists failure_reason text;

create table if not exists public.payment_events (
  id         bigint generated always as identity primary key,
  payment_id uuid not null references public.payments(id) on delete cascade,
  source     text not null check (source in ('create','webhook','admin','system')),
  status     text not null,
  gateway_order_id text,
  payload    jsonb,
  created_at timestamptz not null default now()
);
create index if not exists payment_events_payment_idx on public.payment_events(payment_id, created_at);

-- ---------- Notifikasi ----------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  audience    text not null check (audience in ('admin','customer')),
  order_id    uuid references public.orders(id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text,
  read_at     timestamptz,
  wa_status   text not null default 'skipped' check (wa_status in ('skipped','pending','sent','failed')),
  wa_to       text,
  wa_error    text,
  wa_attempts int not null default 0,
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_audience_idx on public.notifications(audience, created_at desc);
create index if not exists notifications_order_idx on public.notifications(order_id);
create index if not exists notifications_wa_idx on public.notifications(wa_status) where wa_status = 'pending';

alter table public.store_settings add column if not exists wa_notify_enabled boolean not null default false;
alter table public.store_settings add column if not exists online_payment_enabled boolean not null default false;
alter table public.store_settings add column if not exists payment_expiry_minutes int not null default 30 check (payment_expiry_minutes between 5 and 1440);
alter table public.store_settings add column if not exists whatsapp_order_enabled boolean not null default true;

-- ---------- Brand Information, Pass, Wi-Fi (INTERNAL ADMIN) ----------
create table if not exists public.brand_information (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands(id) on delete cascade,
  outlet_id   uuid references public.outlets(id) on delete cascade,
  category    text not null default 'Umum',
  title       text not null check (char_length(title) between 2 and 120),
  content     text not null default '',
  valid_from  date,
  valid_until date,
  is_active   boolean not null default true,
  notes       text,
  created_by  uuid references auth.users(id) on delete set null,
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (valid_until is null or valid_from is null or valid_until >= valid_from)
);

create table if not exists public.brand_passes (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands(id) on delete cascade,
  outlet_id   uuid references public.outlets(id) on delete set null,
  label       text not null check (char_length(label) between 1 and 80),
  pass_code   text not null check (char_length(pass_code) between 1 and 200),
  valid_from  date,
  valid_until date,
  is_active   boolean not null default true,
  notes       text,
  created_by  uuid references auth.users(id) on delete set null,
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (valid_until is null or valid_from is null or valid_until >= valid_from)
);

create table if not exists public.wifi_passwords (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id) on delete cascade,
  brand_id    uuid references public.brands(id) on delete cascade,
  valid_date  date not null,
  ssid        text,
  password    text not null check (char_length(password) between 1 and 120),
  is_active   boolean not null default true,
  notes       text,
  created_by  uuid references auth.users(id) on delete set null,
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- satu password AKTIF per outlet per tanggal → tidak tertukar
create unique index if not exists wifi_active_uq on public.wifi_passwords(outlet_id, valid_date) where is_active;

create table if not exists public.admin_activity_logs (
  id           bigint generated always as identity primary key,
  actor        uuid references auth.users(id) on delete set null,
  actor_name   text,
  action       text not null,
  table_name   text not null,
  record_id    text,
  summary      text,
  old_data     jsonb,
  new_data     jsonb,
  is_sensitive boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists admin_logs_idx on public.admin_activity_logs(table_name, record_id, created_at desc);

-- ---------- View penamaan sesuai spesifikasi ----------
create or replace view public.customers with (security_invoker = true) as
  select id, name, whatsapp, order_count, created_at, last_order_at from public.users;
create or replace view public.admin_users with (security_invoker = true) as
  select user_id, display_name, role, is_active, can_view_secrets, created_at from public.admins;
create or replace view public.product_customizations with (security_invoker = true) as
  select p.id as product_id, g.id as group_id, g.name as group_name, g.selection, g.is_required, g.max_select,
         v.id as option_id, v.label, v.price_delta, v.is_default, (v.product_id is not null) as product_specific
  from public.products p
  join public.variant_groups g on g.brand_id = p.brand_id and g.is_active and not (g.id = any(p.excluded_group_ids))
  join public.product_variants v on v.group_id = g.id and v.is_active and (v.product_id is null or v.product_id = p.id);

-- ---------- updated_at ----------
do $$ declare t text; begin
  foreach t in array array['outlets','order_queues','brand_information','brand_passes','wifi_passwords'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;
