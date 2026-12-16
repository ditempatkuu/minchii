-- =====================================================================
-- minchii! coffe — 0001 schema
-- Jalankan berurutan: 0001 → 0002 → 0003 → 0004, lalu seed.sql
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enum ----------
do $$ begin
  create type public.order_status as enum (
    'menunggu_pembayaran',
    'menunggu_verifikasi',
    'pembayaran_dikonfirmasi',
    'pesanan_diterima',
    'sedang_diproses',
    'siap_diambil',
    'selesai',
    'dibatalkan'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('unpaid','waiting_verification','paid','rejected','refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.queue_status as enum ('waiting','called','processing','ready','done','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.admin_role as enum ('staff','admin','owner');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.discount_type as enum ('percent','nominal');
exception when duplicate_object then null; end $$;

-- ---------- Admin ----------
create table if not exists public.admins (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Admin',
  role         public.admin_role not null default 'admin',
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ---------- Pelanggan ----------
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  whatsapp      text not null unique,          -- format 62xxxxxxxxxx
  order_count   int  not null default 0,
  created_at    timestamptz not null default now(),
  last_order_at timestamptz
);

-- ---------- Brand & katalog ----------
create table if not exists public.brands (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name                  text not null check (char_length(name) between 2 and 60),
  short_name            text,
  tagline               text,
  description           text,
  logo_url              text,
  banner_url            text,
  color                 text not null default '#F7B8D0' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  queue_prefix          text not null unique check (queue_prefix ~ '^[A-Z]$'),
  is_active             boolean not null default true,   -- tampil di website
  is_available          boolean not null default true,   -- menerima pesanan
  queue_paused          boolean not null default false,  -- antrean dijeda
  base_wait_minutes     int not null default 10 check (base_wait_minutes between 0 and 600),
  avg_minutes_per_order int not null default 5  check (avg_minutes_per_order between 0 and 120),
  price_cap_enabled     boolean not null default false,  -- harga tidak boleh > harga referensi
  sort_order            int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table if not exists public.product_categories (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references public.brands(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (brand_id, name)
);

create table if not exists public.products (
  id                 uuid primary key default gen_random_uuid(),
  brand_id           uuid not null references public.brands(id) on delete cascade,
  category_id        uuid references public.product_categories(id) on delete set null,
  name               text not null check (char_length(name) between 2 and 80),
  description        text,
  image_url          text,
  price              int not null check (price >= 0 and price <= 10000000),
  reference_price    int check (reference_price is null or reference_price >= 0),
  is_active          boolean not null default true,
  is_popular         boolean not null default false,
  is_sample          boolean not null default false,  -- data contoh, BUKAN harga resmi
  art_color          text not null default '#C8A27A' check (art_color ~ '^#[0-9A-Fa-f]{6}$'),
  excluded_group_ids uuid[] not null default '{}',
  sort_order         int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists products_brand_idx on public.products(brand_id);

-- Grup varian per brand (Ukuran, Gula, Es, Topping, ...)
create table if not exists public.variant_groups (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  selection   text not null default 'single' check (selection in ('single','multi')),
  is_required boolean not null default true,
  max_select  int check (max_select is null or max_select >= 1),
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists variant_groups_brand_idx on public.variant_groups(brand_id);

-- Pilihan varian. product_id NULL = berlaku untuk semua produk brand tsb.
create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.variant_groups(id) on delete cascade,
  product_id  uuid references public.products(id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 40),
  price_delta int not null default 0 check (price_delta between -1000000 and 1000000),
  is_default  boolean not null default false,
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists product_variants_group_idx on public.product_variants(group_id);

-- ---------- Lokasi pickup ----------
create table if not exists public.pickup_locations (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid references public.brands(id) on delete cascade, -- NULL = titik pickup umum
  name       text not null,
  address    text not null,
  maps_url   text,
  notes      text,
  is_active  boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Promo ----------
create table if not exists public.promotions (
  id             uuid primary key default gen_random_uuid(),
  code           text unique check (code is null or code ~ '^[A-Z0-9]{3,20}$'), -- NULL = otomatis
  title          text not null,
  description    text,
  discount_type  public.discount_type not null,
  discount_value int not null check (discount_value > 0),
  max_discount   int check (max_discount is null or max_discount > 0),
  min_purchase   int not null default 0 check (min_purchase >= 0),
  brand_ids      uuid[],                       -- NULL = semua brand
  starts_at      timestamptz,
  ends_at        timestamptz,
  usage_limit    int check (usage_limit is null or usage_limit > 0),
  used_count     int not null default 0,
  is_active      boolean not null default true,
  show_on_home   boolean not null default true,
  created_at     timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- ---------- Pengaturan toko (1 baris) ----------
create table if not exists public.store_settings (
  id                        int primary key default 1 check (id = 1),
  store_name                text not null default 'minchii! coffe',
  tagline                   text not null default 'Semua minuman favoritmu, satu tempat ♡',
  is_open                   boolean not null default true,  -- saklar utama
  use_hours                 boolean not null default true,  -- ikut jam operasional
  operating_hours           jsonb not null default '{}'::jsonb,
  timezone                  text not null default 'Asia/Jakarta',
  whatsapp                  text not null default '6285808441572' check (whatsapp ~ '^62[0-9]{8,13}$'),
  instagram                 text not null default 'wwdiaaarc',
  owner_name                text not null default 'Dhea',
  qris_image_url            text,
  qris_merchant_name        text,
  payment_instructions      text not null default '',
  pickup_info               text not null default '',
  pickup_methods            text[] not null default array['Ambil sendiri di outlet','Diambil driver ojol (dipesan pelanggan)'],
  checkout_message_template text not null default '',
  closed_message            text not null default 'Toko sedang tutup. Kamu tetap bisa lihat-lihat menu dulu ya ♡',
  announcement              text,
  terms                     text not null default '',
  warranty_info             text not null default '',
  faq                       jsonb not null default '[]'::jsonb,
  mascot_image_url          text,      -- isi hanya dengan aset yang punya izin penggunaan
  service_fee_per_cup       int not null default 0 check (service_fee_per_cup between 0 and 100000),
  max_pending_per_phone     int not null default 3 check (max_pending_per_phone between 1 and 20),
  updated_at                timestamptz not null default now()
);

-- ---------- Pesanan ----------
create table if not exists public.orders (
  id                       uuid primary key default gen_random_uuid(),
  order_code               text not null unique,
  user_id                  uuid references public.users(id) on delete set null,
  customer_name            text not null,
  customer_whatsapp        text not null,
  pickup_location_id       uuid references public.pickup_locations(id) on delete set null,
  pickup_location_snapshot jsonb,
  pickup_method            text not null,
  pickup_type              text not null check (pickup_type in ('now','scheduled')),
  pickup_time              timestamptz,
  notes                    text,
  subtotal                 int not null check (subtotal >= 0),
  service_fee              int not null default 0 check (service_fee >= 0),
  discount                 int not null default 0 check (discount >= 0),
  total                    int not null check (total >= 0),
  promo_id                 uuid references public.promotions(id) on delete set null,
  promo_code               text,
  status                   public.order_status not null default 'menunggu_pembayaran',
  cancel_reason            text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  paid_at                  timestamptz,
  completed_at             timestamptz
);
create index if not exists orders_created_idx on public.orders(created_at desc);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_wa_idx on public.orders(customer_whatsapp);

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  product_id   uuid references public.products(id) on delete set null,
  brand_id     uuid not null references public.brands(id),
  product_name text not null,
  base_price   int not null,
  unit_price   int not null,
  quantity     int not null check (quantity between 1 and 20),
  line_total   int not null,
  options      jsonb not null default '[]'::jsonb,
  options_text text not null default '',
  notes        text,
  created_at   timestamptz not null default now()
);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_items_brand_idx on public.order_items(brand_id);

create table if not exists public.payments (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null unique references public.orders(id) on delete cascade,
  method                 text not null default 'qris',
  provider               text not null default 'manual', -- 'manual' sekarang; nanti nama payment gateway
  provider_ref           text,                           -- ID transaksi gateway (nanti)
  raw_payload            jsonb,                          -- payload webhook gateway (nanti)
  amount                 int not null,
  status                 public.payment_status not null default 'unpaid',
  proof_path             text,                           -- path di bucket payment-proofs
  customer_marked_paid_at timestamptz,
  verified_by            uuid references auth.users(id) on delete set null,
  verified_at            timestamptz,
  rejected_reason        text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- ---------- Antrean ----------
create table if not exists public.queue_counters (
  brand_id   uuid not null references public.brands(id) on delete cascade,
  queue_date date not null,
  last_seq   int not null default 0,
  primary key (brand_id, queue_date)
);

create table if not exists public.queues (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  brand_id   uuid not null references public.brands(id),
  queue_date date not null,
  seq        int not null,
  queue_code text not null,
  status     public.queue_status not null default 'waiting',
  called_at  timestamptz,
  done_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, queue_date, seq),
  unique (order_id, brand_id)
);
create index if not exists queues_brand_date_idx on public.queues(brand_id, queue_date, status);

-- ---------- Riwayat ----------
create table if not exists public.price_history (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references public.products(id) on delete cascade,
  old_price       int,
  new_price       int,
  old_reference   int,
  new_reference   int,
  changed_by      uuid references auth.users(id) on delete set null,
  changed_at      timestamptz not null default now()
);
create index if not exists price_history_product_idx on public.price_history(product_id, changed_at desc);

create table if not exists public.order_events (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders(id) on delete cascade,
  event       text not null,
  from_status public.order_status,
  to_status   public.order_status,
  note        text,
  actor       uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events(order_id, created_at);
create index if not exists order_events_created_idx on public.order_events(created_at desc);
