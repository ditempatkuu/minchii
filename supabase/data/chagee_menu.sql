-- =====================================================================
-- MENU CHAGEE — dari poster menu (36 menu) + pilihan Size/Ice/Sweetness
--   price           = harga yang dibayar pelanggan (ukuran Regular)
--   reference_price = harga asli → tampil DICORET (hanya menu "Favorit")
-- Poster mencantumkan "R | L" (Regular | Large) dalam ribuan rupiah;
-- selisih Large dibuat pilihan khusus-menu (price_delta).
-- Foto: public/menu/chagee/*.webp. Oat Milk tidak dimasukkan.
--
-- Jalankan di SQL Editor SETELAH seed.sql dan migrasi 0011.
-- Aman dijalankan ulang (menu dicocokkan lewat nama).
-- =====================================================================

begin;

do $$
declare
  b uuid;
  g_sm uuid; g_sz uuid; g_ice uuid; g_sw uuid;
begin
  select id into b from public.brands where slug = 'chagee';
  if b is null then raise exception 'Brand chagee belum ada. Jalankan seed.sql dulu.'; end if;

  insert into public.product_categories (brand_id, name, sort_order)
  select b, v.name, v.so from (values
    ('New Menu', 1),
    ('Favorit', 2),
    ('BO·YA Series', 3),
    ('Earl Grey Series', 4),
    ('Teaspresso Latte Series', 5),
    ('Snow Cap Series', 6),
    ('Matcha Series', 7),
    ('Fruit Tea Series', 8),
    ('Frappe Series', 9),
    ('Brewed Tea Series', 10)
  ) as v(name, so)
  on conflict (brand_id, name) do update set sort_order = excluded.sort_order;

  create temp table _cg (name text, category text, ref_price int, promo_price int, image_url text, art_color text, size_kind text, ice_kind text, large_delta int, popular boolean, sort_order int) on commit drop;
  insert into _cg values
  ('BO·YA Mango Jasmine Green Milk Tea', 'BO·YA Series', null, 37000, '/menu/chagee/boya-mango-jasmine-green-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 300),
  ('BO·YA Mango Jasmine Green Brewed Tea', 'BO·YA Series', null, 30000, '/menu/chagee/boya-mango-jasmine-green-brewed-tea.webp', '#9DB8A0', 'plain', 'ice', 3000, false, 301),
  ('Earl Grey Milk Tea with Cocoa Cloud', 'Earl Grey Series', null, 48000, '/menu/chagee/earl-grey-milk-tea-cocoa-cloud.webp', '#9DB8A0', 'none', 'ice', null, true, 402),
  ('Earl Grey Milk Tea', 'Earl Grey Series', null, 37000, '/menu/chagee/earl-grey-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 403),
  ('Lemon Earl Grey Fruit Tea', 'Earl Grey Series', null, 32000, '/menu/chagee/lemon-earl-grey-fruit-tea.webp', '#9DB8A0', 'plain', 'ice', 11000, false, 404),
  ('Da Hong Pao Teaspresso Latte', 'Teaspresso Latte Series', null, 39000, '/menu/chagee/da-hong-pao-teaspresso-latte.webp', '#9DB8A0', 'none', 'ice', null, false, 505),
  ('Lapsang Souchong Teaspresso Latte', 'Teaspresso Latte Series', null, 39000, '/menu/chagee/lapsang-souchong-teaspresso-latte.webp', '#9DB8A0', 'none', 'ice', null, false, 506),
  ('Da Hong Pao Snow Cap Milk Tea', 'Snow Cap Series', null, 45000, '/menu/chagee/da-hong-pao-snow-cap-milk-tea.webp', '#9DB8A0', 'none', 'ice', null, false, 607),
  ('Osmanthus Oolong Snow Cap Milk Tea', 'Snow Cap Series', null, 45000, '/menu/chagee/osmanthus-oolong-snow-cap-milk-tea.webp', '#9DB8A0', 'none', 'ice', null, false, 608),
  ('Jasmine Matcha Pure Tea', 'Matcha Series', null, 35000, '/menu/chagee/jasmine-matcha-pure-tea.webp', '#9DB8A0', 'none', 'ice', null, false, 709),
  ('Signature Matcha Latte', 'Matcha Series', null, 39000, '/menu/chagee/signature-matcha-latte.webp', '#9DB8A0', 'none', 'ice', null, false, 710),
  ('Chocolate Cookie Matcha Frappe', 'Matcha Series', null, 55000, '/menu/chagee/chocolate-cookie-matcha-frappe.webp', '#9DB8A0', 'none', 'none', null, false, 711),
  ('Lemon Da Hong Pao Fruit Tea', 'Fruit Tea Series', null, 31000, '/menu/chagee/lemon-da-hong-pao-fruit-tea.webp', '#9DB8A0', 'plain', 'ice', 4000, false, 812),
  ('Lemon Jasmine Green Fruit Tea', 'Fruit Tea Series', null, 31000, '/menu/chagee/lemon-jasmine-green-fruit-tea.webp', '#9DB8A0', 'plain', 'ice', 4000, false, 813),
  ('Lychee Jasmine Green Fruit Tea', 'Fruit Tea Series', null, 31000, '/menu/chagee/lychee-jasmine-green-fruit-tea.webp', '#9DB8A0', 'plain', 'ice', 4000, false, 814),
  ('Yuzu Jasmine Green Fruit Tea', 'Fruit Tea Series', null, 31000, '/menu/chagee/yuzu-jasmine-green-fruit-tea.webp', '#9DB8A0', 'plain', 'ice', 4000, false, 815),
  ('Chocolate Cookie Lapsang Souchong Teaspresso Frappe', 'Frappe Series', null, 55000, '/menu/chagee/chocolate-cookie-lapsang-teaspresso-frappe.webp', '#9DB8A0', 'none', 'none', null, false, 916),
  ('Caramel Da Hong Pao Teaspresso Frappe', 'Frappe Series', null, 55000, '/menu/chagee/caramel-da-hong-pao-teaspresso-frappe.webp', '#9DB8A0', 'none', 'none', null, false, 917),
  ('Peach Oolong Brewed Tea', 'Brewed Tea Series', null, 30000, '/menu/chagee/peach-oolong-brewed-tea.webp', '#9DB8A0', 'plain', 'ice', 5000, false, 1018),
  ('Osmanthus Oolong Brewed Tea', 'Brewed Tea Series', null, 25000, '/menu/chagee/osmanthus-oolong-brewed-tea.webp', '#9DB8A0', 'plain', 'ice', 5000, false, 1019),
  ('Glutinous Green Brewed Tea', 'Brewed Tea Series', null, 25000, '/menu/chagee/glutinous-green-brewed-tea.webp', '#9DB8A0', 'plain', 'ice', 5000, false, 1020),
  ('Da Hong Pao Brewed Tea', 'Brewed Tea Series', null, 30000, '/menu/chagee/da-hong-pao-brewed-tea.webp', '#9DB8A0', 'plain', 'ice', 5000, false, 1021),
  ('Tie Guan Yin Brewed Tea', 'Brewed Tea Series', null, 30000, '/menu/chagee/tie-guan-yin-brewed-tea.webp', '#9DB8A0', 'plain', 'ice', 5000, false, 1022),
  ('Hojicha Genmai Milk Tea', 'New Menu', null, 37000, '/menu/chagee/hojicha-genmai-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 123),
  ('Lychee Jasmine Green Milk Tea', 'New Menu', null, 35000, '/menu/chagee/lychee-jasmine-green-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 124),
  ('Yuzu Jasmine Green Milk Tea', 'New Menu', null, 35000, '/menu/chagee/yuzu-jasmine-green-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 125),
  ('Pandan Coco Lapsang Souchong Milk Tea', 'New Menu', null, 37000, '/menu/chagee/pandan-coco-lapsang-souchong-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 4000, false, 126),
  ('Pandan Coco Glutinous Green Milk Tea', 'New Menu', null, 37000, '/menu/chagee/pandan-coco-glutinous-green-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 4000, false, 127),
  ('Apple English Breakfast Milk Tea', 'New Menu', null, 37000, '/menu/chagee/apple-english-breakfast-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 4000, false, 128),
  ('Glutinous Green Milk Tea', 'Favorit', 43000, 35000, '/menu/chagee/glutinous-green-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 229),
  ('Lapsang Souchong Black Milk Tea', 'Favorit', 45000, 36000, '/menu/chagee/lapsang-souchong-black-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 6000, false, 230),
  ('Peach Oolong Milk Tea', 'Favorit', 43000, 35000, '/menu/chagee/peach-oolong-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 231),
  ('Bo.Ya Jasmine Green Milk Tea', 'Favorit', 42000, 34000, '/menu/chagee/boya-jasmine-green-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, true, 232),
  ('Da Hong Pao Milk Tea', 'Favorit', 43000, 35000, '/menu/chagee/da-hong-pao-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, true, 233),
  ('Osmanthus Oolong Milk Tea', 'Favorit', 43000, 35000, '/menu/chagee/osmanthus-oolong-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 234),
  ('Tie Guan Yin Milk Tea', 'Favorit', 43000, 35000, '/menu/chagee/tie-guan-yin-milk-tea.webp', '#9DB8A0', 'milk', 'ice', 5000, false, 235);

  update public.products p set category_id = c.id, price = m.promo_price, reference_price = m.ref_price,
    image_url = m.image_url, art_color = m.art_color, is_sample = false, is_active = true,
    is_popular = m.popular, sort_order = m.sort_order, updated_at = now()
  from _cg m join public.product_categories c on c.brand_id = b and c.name = m.category
  where p.brand_id = b and lower(p.name) = lower(m.name);

  insert into public.products (brand_id, category_id, name, image_url, price, reference_price, is_active, is_sample, is_popular, art_color, sort_order)
  select b, c.id, m.name, m.image_url, m.promo_price, m.ref_price, true, false, m.popular, m.art_color, m.sort_order
  from _cg m join public.product_categories c on c.brand_id = b and c.name = m.category
  where not exists (select 1 from public.products p where p.brand_id = b and lower(p.name) = lower(m.name));

  -- Grup pilihan
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, v.n, 'single', true, v.so from (values ('Size & Milk',1),('Size',2),('Ice Level',3),('Sweetness Level',4)) v(n,so)
    where not exists (select 1 from public.variant_groups g where g.brand_id = b and g.name = v.n);
  select id into g_sm  from public.variant_groups where brand_id = b and name = 'Size & Milk';
  select id into g_sz  from public.variant_groups where brand_id = b and name = 'Size';
  select id into g_ice from public.variant_groups where brand_id = b and name = 'Ice Level';
  select id into g_sw  from public.variant_groups where brand_id = b and name = 'Sweetness Level';

  create temp table _co (grp uuid, label text, is_default boolean, so int) on commit drop;
  insert into _co values
    (g_sm,'Regular - Fresh Milk',true,1),
    (g_sz,'Regular',true,1),
    (g_ice,'Normal Ice',true,1),(g_ice,'Less Ice',false,2),(g_ice,'No Ice',false,3),(g_ice,'Hot',false,4),
    (g_sw,'Normal Sweet',true,1),(g_sw,'Less Sweet',false,2),(g_sw,'Slightly Sweet',false,3),(g_sw,'No Additional Sugar',false,4);
  update public.product_variants v set price_delta = 0, is_default = o.is_default, sort_order = o.so, is_active = true
    from _co o where v.group_id = o.grp and v.product_id is null and v.label = o.label;
  insert into public.product_variants(group_id, label, price_delta, is_default, sort_order)
    select o.grp, o.label, 0, o.is_default, o.so from _co o
    where not exists (select 1 from public.product_variants v where v.group_id = o.grp and v.product_id is null and v.label = o.label);

  -- Large: khusus per menu (selisih harga L - R dari poster)
  insert into public.product_variants(group_id, product_id, label, price_delta, is_default, sort_order)
    select case when m.size_kind = 'milk' then g_sm else g_sz end, p.id,
           case when m.size_kind = 'milk' then 'Large - Fresh Milk' else 'Large' end, m.large_delta, false, 2
    from _cg m join public.products p on p.brand_id = b and lower(p.name) = lower(m.name)
    where m.size_kind in ('milk','plain')
      and not exists (select 1 from public.product_variants v where v.product_id = p.id
                      and v.group_id = case when m.size_kind = 'milk' then g_sm else g_sz end and v.label like 'Large%');
  update public.product_variants v set price_delta = m.large_delta, is_active = true
    from _cg m join public.products p on p.brand_id = b and lower(p.name) = lower(m.name)
    where v.product_id = p.id and v.label like 'Large%' and m.size_kind in ('milk','plain');

  -- Grup bawaan seed (Ukuran, Level gula, dst) dan grup yang tidak relevan disembunyikan per menu
  update public.products p set excluded_group_ids = coalesce((
    select array_agg(g.id) from public.variant_groups g
    where g.brand_id = b and not (
      (g.id = g_sm  and m.size_kind = 'milk') or
      (g.id = g_sz  and m.size_kind = 'plain') or
      (g.id = g_ice and m.ice_kind = 'ice') or
      (g.id = g_sw)
    )), '{}')
  from _cg m where p.brand_id = b and lower(p.name) = lower(m.name);
end $$;

commit;

-- Cek hasil:
-- select c.name kategori, p.name, p.reference_price asli, p.price promo from products p
-- join brands b on b.id = p.brand_id left join product_categories c on c.id = p.category_id
-- where b.slug = 'chagee' order by p.sort_order;
