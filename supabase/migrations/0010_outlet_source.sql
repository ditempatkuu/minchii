-- 0010: penanda sumber data outlet (untuk impor outlet resmi yang bisa diulang tanpa duplikat)
alter table public.outlets add column if not exists source text;
alter table public.outlets add column if not exists source_ref text;
alter table public.outlets add column if not exists source_synced_at timestamptz;
create unique index if not exists outlets_source_ref_uq
  on public.outlets(brand_id, source, source_ref) where source_ref is not null;
create index if not exists outlets_province_idx on public.outlets(province);
