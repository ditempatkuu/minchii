-- =====================================================================
-- MENU TOMORO COFFEE — dari PDF menu (31 menu) + pilihan Suhu, Susu, Topping
--   price           = harga yang dibayar pelanggan (harga promo di aplikasi)
--   reference_price = harga asli → tampil DICORET
-- Foto: public/menu/tomoro/*.webp (dipotong dari tangkapan layar menu di PDF).
--
-- Pilihan (dari contoh tampilan):
--   Suhu    : Iced (default) / Hot
--   Susu    : Master Milk (default) / Oat Milk / Coconut Milk
--   Topping : No Topping (default) / Sea Salt Cloud / Cheese Cloud / Whipping cream
-- Harga tambahan semua Rp0 karena belum tertulis di sumber. Atur lewat admin → Varian.
-- Tea Series & Black Coffee hanya memakai pilihan Suhu (Susu & Topping disembunyikan).
--
-- Catatan data: "Cappuccino" muncul dua kali di PDF (Rp17.500 dan Rp17.000); dipakai Rp17.500.
-- Kategori "Pistachio Series" adalah nama sementara (judulnya tidak terlihat di PDF).
--
-- Jalankan di SQL Editor SETELAH seed.sql dan migrasi 0011.
-- Aman dijalankan ulang (menu dicocokkan lewat nama).
-- =====================================================================

begin;

do $$
declare
  b uuid;
  g_suhu uuid; g_susu uuid; g_top uuid;
begin
  select id into b from public.brands where slug = 'tomoro-coffee';
  if b is null then raise exception 'Brand tomoro-coffee belum ada. Jalankan seed.sql dulu.'; end if;

  insert into public.product_categories (brand_id, name, sort_order)
  select b, v.name, v.so from (values
    ('Tomoro Signature', 1),
    ('Milk Based Coffee', 2),
    ('Black Coffee', 3),
    ('Flavoured Drinks', 4),
    ('Mont Blanc Series', 5),
    ('Pistachio Series', 6),
    ('Tea Series', 7)
  ) as v(name, so)
  on conflict (brand_id, name) do update set sort_order = excluded.sort_order;

  create temp table _tm (name text, category text, ref_price int, promo_price int, image_url text, art_color text, plain boolean, sort_order int) on commit drop;
  insert into _tm values
  ('Mocha Mont Blanc', 'Mont Blanc Series', 28000, 18500, '/menu/tomoro/mocha-mont-blanc.webp', '#E8A87C', false, 500),
  ('Choco Mont Blanc', 'Mont Blanc Series', 29000, 19000, '/menu/tomoro/choco-mont-blanc.webp', '#E8A87C', false, 501),
  ('Peach Jasmine Tea', 'Tea Series', 19000, 14000, '/menu/tomoro/peach-jasmine-tea.webp', '#E8A87C', true, 702),
  ('Strawberry Jasmine Tea', 'Tea Series', 19000, 14000, '/menu/tomoro/strawberry-jasmine-tea.webp', '#E8A87C', true, 703),
  ('Hojicha Oat Latte', 'Tea Series', 30000, 20500, '/menu/tomoro/hojicha-oat-latte.webp', '#E8A87C', true, 704),
  ('Chocolate Signature', 'Flavoured Drinks', 24000, 17000, '/menu/tomoro/chocolate-signature.webp', '#E8A87C', false, 405),
  ('Chocolate Oat Latte', 'Flavoured Drinks', 27000, 17500, '/menu/tomoro/chocolate-oat-latte.webp', '#E8A87C', false, 406),
  ('Chocolate Cheese Cloud', 'Flavoured Drinks', 27000, 17500, '/menu/tomoro/chocolate-cheese-cloud.webp', '#E8A87C', false, 407),
  ('Chocolate Salted Cloud', 'Flavoured Drinks', 27000, 17500, '/menu/tomoro/chocolate-salted-cloud.webp', '#E8A87C', false, 408),
  ('Spanish Aren Latte', 'Milk Based Coffee', 28000, 18000, '/menu/tomoro/spanish-aren-latte.webp', '#E8A87C', false, 209),
  ('Coconut Aren Latte', 'Milk Based Coffee', 25000, 17500, '/menu/tomoro/coconut-aren-latte.webp', '#E8A87C', false, 210),
  ('Cheese Cloud Latte', 'Milk Based Coffee', 26000, 17500, '/menu/tomoro/cheese-cloud-latte.webp', '#E8A87C', false, 211),
  ('Cappuccino', 'Milk Based Coffee', 24000, 17500, '/menu/tomoro/cappuccino.webp', '#E8A87C', false, 212),
  ('Caffe Mocha', 'Milk Based Coffee', 25000, 17500, '/menu/tomoro/caffe-mocha.webp', '#E8A87C', false, 213),
  ('Breve Latte', 'Milk Based Coffee', 30000, 20500, '/menu/tomoro/breve-latte.webp', '#E8A87C', false, 214),
  ('Spanish Latte', 'Milk Based Coffee', 25000, 17500, '/menu/tomoro/spanish-latte.webp', '#E8A87C', false, 215),
  ('Caramel Macchiato Salted Cloud', 'Milk Based Coffee', 29000, 19500, '/menu/tomoro/caramel-macchiato-salted-cloud.webp', '#E8A87C', false, 216),
  ('Caramel Cheese Latte', 'Milk Based Coffee', 26000, 17500, '/menu/tomoro/caramel-cheese-latte.webp', '#E8A87C', false, 217),
  ('Kopi Susu Aren', 'Milk Based Coffee', 18000, 14000, '/menu/tomoro/kopi-susu-aren.webp', '#E8A87C', false, 218),
  ('TOMORO Coconut Latte', 'Milk Based Coffee', 23000, 16500, '/menu/tomoro/tomoro-coconut-latte.webp', '#E8A87C', false, 219),
  ('TOMORO Oat Latte', 'Milk Based Coffee', 24000, 17000, '/menu/tomoro/tomoro-oat-latte.webp', '#E8A87C', false, 220),
  ('Caramel Macchiato', 'Milk Based Coffee', 26000, 17000, '/menu/tomoro/caramel-macchiato.webp', '#E8A87C', false, 221),
  ('Caffe Americano', 'Black Coffee', 18000, 14000, '/menu/tomoro/caffe-americano.webp', '#E8A87C', true, 322),
  ('Strawberry Americano', 'Black Coffee', 19000, 14000, '/menu/tomoro/strawberry-americano.webp', '#E8A87C', true, 323),
  ('Peach Americano', 'Black Coffee', 19000, 14000, '/menu/tomoro/peach-americano.webp', '#E8A87C', true, 324),
  ('Triple Dubai Pistachio Chocolate', 'Pistachio Series', 32000, 19500, '/menu/tomoro/triple-dubai-pistachio-chocolate.webp', '#E8A87C', false, 625),
  ('Triple Pistachio Latte', 'Pistachio Series', 29000, 18500, '/menu/tomoro/triple-pistachio-latte.webp', '#E8A87C', false, 626),
  ('Triple Pistachio Matcha', 'Pistachio Series', 32000, 19500, '/menu/tomoro/triple-pistachio-matcha.webp', '#E8A87C', false, 627),
  ('TOMORO Aren Latte', 'Tomoro Signature', 21000, 17000, '/menu/tomoro/tomoro-aren-latte.webp', '#E8A87C', false, 128),
  ('Matcha Latte', 'Tomoro Signature', 27000, 19500, '/menu/tomoro/matcha-latte.webp', '#E8A87C', false, 129),
  ('Caffe Latte', 'Tomoro Signature', 24000, 17500, '/menu/tomoro/caffe-latte.webp', '#E8A87C', false, 130);

  -- Menu contoh bawaan seed dinonaktifkan (tidak dihapus) agar tidak bercampur dengan menu asli
  update public.products p set is_active = false, updated_at = now()
    where p.brand_id = b and p.is_sample = true
      and not exists (select 1 from _tm m where lower(m.name) = lower(p.name));

  update public.products p set category_id = c.id, price = m.promo_price, reference_price = m.ref_price,
    image_url = m.image_url, art_color = m.art_color, is_sample = false, is_active = true,
    is_popular = false, sort_order = m.sort_order, updated_at = now()
  from _tm m join public.product_categories c on c.brand_id = b and c.name = m.category
  where p.brand_id = b and lower(p.name) = lower(m.name);

  insert into public.products (brand_id, category_id, name, image_url, price, reference_price, is_active, is_sample, is_popular, art_color, sort_order)
  select b, c.id, m.name, m.image_url, m.promo_price, m.ref_price, true, false, false, m.art_color, m.sort_order
  from _tm m join public.product_categories c on c.brand_id = b and c.name = m.category
  where not exists (select 1 from public.products p where p.brand_id = b and lower(p.name) = lower(m.name));

  -- Grup pilihan (satu pilihan, wajib)
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, v.n, 'single', true, v.so from (values ('Suhu',1),('Susu',2),('Topping',3)) v(n,so)
    where not exists (select 1 from public.variant_groups g where g.brand_id = b and g.name = v.n);
  select id into g_suhu from public.variant_groups where brand_id = b and name = 'Suhu';
  select id into g_susu from public.variant_groups where brand_id = b and name = 'Susu';
  select id into g_top  from public.variant_groups where brand_id = b and name = 'Topping';

  create temp table _to (grp uuid, label text, is_default boolean, so int) on commit drop;
  insert into _to values
    (g_suhu,'Iced',true,1),(g_suhu,'Hot',false,2),
    (g_susu,'Master Milk',true,1),(g_susu,'Oat Milk',false,2),(g_susu,'Coconut Milk',false,3),
    (g_top,'No Topping',true,1),(g_top,'Sea Salt Cloud',false,2),(g_top,'Cheese Cloud',false,3),(g_top,'Whipping cream',false,4);
  update public.product_variants v set is_default = o.is_default, sort_order = o.so, is_active = true
    from _to o where v.group_id = o.grp and v.product_id is null and v.label = o.label;
  insert into public.product_variants(group_id, label, price_delta, is_default, sort_order)
    select o.grp, o.label, 0, o.is_default, o.so from _to o
    where not exists (select 1 from public.product_variants v where v.group_id = o.grp and v.product_id is null and v.label = o.label);

  -- Grup bawaan seed lain disembunyikan; Tea & Black Coffee hanya Suhu
  update public.products p set excluded_group_ids = coalesce((
    select array_agg(g.id) from public.variant_groups g
    where g.brand_id = b and not (g.id = g_suhu or (not m.plain and g.id in (g_susu, g_top)))
  ), '{}')
  from _tm m where p.brand_id = b and lower(p.name) = lower(m.name);
end $$;

commit;

-- Cek hasil:
-- select c.name kategori, p.name, p.reference_price asli, p.price promo from products p
-- join brands b on b.id = p.brand_id left join product_categories c on c.id = p.category_id
-- where b.slug = 'tomoro-coffee' and p.is_active order by p.sort_order;
