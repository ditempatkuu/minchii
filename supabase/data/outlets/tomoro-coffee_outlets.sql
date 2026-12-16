-- Impor outlet tomoro-coffee (0 outlet) dari supabase/data/outlets/tomoro-coffee.csv.
-- Dibuat oleh scripts/outlets-csv-to-sql.mjs. Aman dijalankan berulang (upsert berdasarkan ref).
-- Pengaturan admin (delivery, ongkir, antrean, menu & harga outlet) TIDAK ditimpa.
-- Jalankan SETELAH seed.sql dan migrasi 0010_outlet_source.sql.
begin;

create temp table _imp (ref text primary key, name text, province text, city text, district text, address text,
  latitude numeric(9,6), longitude numeric(9,6), maps_url text, operating_hours jsonb, info text, is_active boolean, sort_order int) on commit drop;
-- (CSV masih kosong: isi dulu lalu jalankan ulang skrip ini)

do $$
declare v_brand uuid; v_new int; v_upd int;
begin
  select id into v_brand from public.brands where slug = 'tomoro-coffee';
  if v_brand is null then raise exception 'Brand tomoro-coffee belum ada. Jalankan seed.sql dulu.'; end if;

  update public.outlets o set
    name = i.name, province = i.province, city = i.city, district = coalesce(i.district, o.district), address = i.address,
    latitude = coalesce(i.latitude, o.latitude), longitude = coalesce(i.longitude, o.longitude), maps_url = i.maps_url,
    operating_hours = case when i.operating_hours = '{}'::jsonb then o.operating_hours else i.operating_hours end,
    info = i.info, source_synced_at = now()
  from _imp i where o.brand_id = v_brand and o.source = 'csv-import' and o.source_ref = i.ref;
  get diagnostics v_upd = row_count;

  insert into public.outlets(brand_id, name, province, city, district, address, latitude, longitude, maps_url,
    operating_hours, info, is_active, accepts_pickup, accepts_delivery, sort_order, source, source_ref, source_synced_at)
  select v_brand, i.name, i.province, i.city, i.district, i.address, i.latitude, i.longitude, i.maps_url,
    i.operating_hours, i.info, i.is_active, true, false, i.sort_order, 'csv-import', i.ref, now()
  from _imp i
  where not exists (select 1 from public.outlets o where o.brand_id = v_brand and o.source = 'csv-import' and o.source_ref = i.ref);
  get diagnostics v_new = row_count;

  raise notice 'tomoro-coffee: % outlet baru, % diperbarui', v_new, v_upd;
end $$;

commit;
