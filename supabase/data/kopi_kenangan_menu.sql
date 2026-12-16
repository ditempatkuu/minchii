-- =====================================================================
-- MENU KOPI KENANGAN — harga asli & harga promo (88 menu)
-- Sumber: PDF "Kopi_kenangan_harga_revisi_22500" (Desember 2026).
--   reference_price = harga asli  → tampil DICORET di website
--   price           = harga promo → harga yang dibayar pelanggan
-- Foto menu ada di public/menu/kopi-kenangan/*.webp (ikut ter-deploy).
-- Menu yang dicoret silang di PDF tidak dimasukkan.
--
-- Jalankan di SQL Editor SETELAH seed.sql dan migrasi 0011.
-- Aman dijalankan ulang: menu dicocokkan lewat nama, jadi tidak dobel.
-- Harga/ketersediaan khusus outlet (outlet_products) tidak disentuh.
-- =====================================================================

begin;

-- Kategori menu Kopi Kenangan
insert into public.product_categories (brand_id, name, sort_order)
select b.id, v.name, v.sort_order
from public.brands b,
(values
  ('Coffee', 1),
  ('Non-Coffee', 2),
  ('Tea', 3),
  ('Kenangan Frappe', 4),
  ('Kenangan Toast', 5),
  ('Bakery', 6),
  ('Cookies & Cake', 7)
) as v(name, sort_order)
where b.slug = 'kopi-kenangan'
on conflict (brand_id, name) do update set sort_order = excluded.sort_order;

create temp table _kk_menu (name text, category text, ref_price int, promo_price int, image_url text, art_color text, excl text, sort_order int) on commit drop;
insert into _kk_menu values
  ('Oatside Latte', 'Coffee', 26000, 21500, '/menu/kopi-kenangan/oatside-latte.webp', '#B07A4F', 'none', 10),
  ('Oatside Kopi Kenangan Mantan', 'Coffee', 23000, 18500, '/menu/kopi-kenangan/oatside-kopi-kenangan-mantan.webp', '#B07A4F', 'none', 20),
  ('Creamy Aren Latte', 'Coffee', 23000, 18500, '/menu/kopi-kenangan/creamy-aren-latte.webp', '#B07A4F', 'none', 30),
  ('Butterscotch Aren Latte', 'Coffee', 21000, 17000, '/menu/kopi-kenangan/butterscotch-aren-latte.webp', '#B07A4F', 'none', 40),
  ('Butterscotch Sea Salt Latte', 'Coffee', 26000, 21500, '/menu/kopi-kenangan/butterscotch-sea-salt-latte.webp', '#B07A4F', 'none', 50),
  ('Americano', 'Coffee', 17000, 18500, '/menu/kopi-kenangan/americano.webp', '#B07A4F', 'none', 60),
  ('Cappuccino', 'Coffee', 23000, 18500, '/menu/kopi-kenangan/cappuccino.webp', '#B07A4F', 'none', 70),
  ('Latte', 'Coffee', 23000, 18500, '/menu/kopi-kenangan/latte.webp', '#B07A4F', 'none', 80),
  ('Kopi Susu Black Aren', 'Coffee', 22000, 18500, '/menu/kopi-kenangan/kopi-susu-black-aren.webp', '#B07A4F', 'none', 90),
  ('Matcha Espresso', 'Coffee', 27000, 21500, '/menu/kopi-kenangan/matcha-espresso.webp', '#B07A4F', 'none', 100),
  ('Mocha Latte', 'Coffee', 29000, 20000, '/menu/kopi-kenangan/mocha-latte.webp', '#B07A4F', 'none', 110),
  ('Vanilla Latte', 'Coffee', 27000, 21500, '/menu/kopi-kenangan/vanilla-latte.webp', '#B07A4F', 'none', 120),
  ('Avocado Coffee', 'Coffee', 29000, 22500, '/menu/kopi-kenangan/avocado-coffee.webp', '#B07A4F', 'none', 130),
  ('Spanish Latte', 'Coffee', 20000, 18500, '/menu/kopi-kenangan/spanish-latte.webp', '#B07A4F', 'none', 140),
  ('Cafe Malt Latte', 'Coffee', 24000, 21500, '/menu/kopi-kenangan/cafe-malt-latte.webp', '#B07A4F', 'none', 150),
  ('Kopi Kenangan Mantan', 'Coffee', 19000, 14500, '/menu/kopi-kenangan/kopi-kenangan-mantan.webp', '#B07A4F', 'none', 160),
  ('Caramel Latte', 'Coffee', 27000, 21500, '/menu/kopi-kenangan/caramel-latte.webp', '#B07A4F', 'none', 170),
  ('Dua Shot Iced Shaken', 'Coffee', 29000, 22500, '/menu/kopi-kenangan/dua-shot-iced-shaken.webp', '#B07A4F', 'none', 180),
  ('Caramel Macchiato', 'Coffee', 29000, 21500, '/menu/kopi-kenangan/caramel-macchiato.webp', '#B07A4F', 'none', 190),
  ('Hazelnut Latte', 'Coffee', 27000, 21500, '/menu/kopi-kenangan/hazelnut-latte.webp', '#B07A4F', 'none', 200),
  ('Bluebericano', 'Coffee', 19000, 14000, '/menu/kopi-kenangan/bluebericano.webp', '#B07A4F', 'none', 210),
  ('Strawbericano', 'Coffee', 19000, 14000, '/menu/kopi-kenangan/strawbericano.webp', '#B07A4F', 'none', 220),
  ('Taro Cloud Latte', 'Coffee', 22000, 17000, '/menu/kopi-kenangan/taro-cloud-latte.webp', '#B07A4F', 'none', 230),
  ('OG Aren Speculoos Latte', 'Coffee', 21000, 17000, '/menu/kopi-kenangan/og-aren-speculoos-latte.webp', '#B07A4F', 'none', 240),
  ('Dua Shot OG Aren', 'Coffee', 25000, 21500, '/menu/kopi-kenangan/dua-shot-og-aren.webp', '#B07A4F', 'none', 250),
  ('Pistachio Aren Latte', 'Coffee', 20000, 16000, '/menu/kopi-kenangan/pistachio-aren-latte.webp', '#B07A4F', 'none', 260),
  ('Raspberry Hibiscus', 'Non-Coffee', 21000, 15500, '/menu/kopi-kenangan/raspberry-hibiscus.webp', '#E8A0B4', 'none', 270),
  ('Susu Grass Jelly', 'Non-Coffee', 25000, 21500, '/menu/kopi-kenangan/susu-grass-jelly.webp', '#E8A0B4', 'none', 280),
  ('Matcha Latte', 'Non-Coffee', 26000, 21500, '/menu/kopi-kenangan/matcha-latte.webp', '#E8A0B4', 'none', 290),
  ('Oatside Matcha Latte', 'Non-Coffee', 26000, 21500, '/menu/kopi-kenangan/oatside-matcha-latte.webp', '#E8A0B4', 'none', 300),
  ('Dutch Chocolate', 'Non-Coffee', 27000, 21500, '/menu/kopi-kenangan/dutch-chocolate.webp', '#E8A0B4', 'none', 310),
  ('Hazelnut Dutch Choco', 'Non-Coffee', 29000, 20500, '/menu/kopi-kenangan/hazelnut-dutch-choco.webp', '#E8A0B4', 'none', 320),
  ('Milo Dinosaurus', 'Non-Coffee', 24000, 21500, '/menu/kopi-kenangan/milo-dinosaurus.webp', '#E8A0B4', 'none', 330),
  ('Oreo Shake', 'Non-Coffee', 27000, 21500, '/menu/kopi-kenangan/oreo-shake.webp', '#E8A0B4', 'none', 340),
  ('Babyccino', 'Non-Coffee', 20000, 17000, '/menu/kopi-kenangan/babyccino.webp', '#E8A0B4', 'none', 350),
  ('Fresh Lemonade', 'Non-Coffee', 19000, 14500, '/menu/kopi-kenangan/fresh-lemonade.webp', '#E8A0B4', 'none', 360),
  ('Avocado Caramel', 'Non-Coffee', 29000, 22500, '/menu/kopi-kenangan/avocado-caramel.webp', '#E8A0B4', 'none', 370),
  ('Avocado Milk', 'Non-Coffee', 25000, 21500, '/menu/kopi-kenangan/avocado-milk.webp', '#E8A0B4', 'none', 380),
  ('Caramel Dutch Choco', 'Non-Coffee', 29000, 22500, '/menu/kopi-kenangan/caramel-dutch-choco.webp', '#E8A0B4', 'none', 390),
  ('Taro Cloud Matcha', 'Non-Coffee', 22000, 18500, '/menu/kopi-kenangan/taro-cloud-matcha.webp', '#E8A0B4', 'none', 400),
  ('Taro Milk', 'Non-Coffee', 19000, 14500, '/menu/kopi-kenangan/taro-milk.webp', '#E8A0B4', 'none', 410),
  ('Lemon Black Tea', 'Tea', 18000, 14500, '/menu/kopi-kenangan/lemon-black-tea.webp', '#D9822B', 'none', 420),
  ('Kenangan Milk Tea', 'Tea', 22000, 18500, '/menu/kopi-kenangan/kenangan-milk-tea.webp', '#D9822B', 'none', 430),
  ('OG Thai Tea', 'Tea', 20000, 15500, '/menu/kopi-kenangan/og-thai-tea.webp', '#D9822B', 'none', 440),
  ('Thai Tea Loaded', 'Tea', 29000, 20500, '/menu/kopi-kenangan/thai-tea-loaded.webp', '#D9822B', 'none', 450),
  ('Hazelnut Choco Milk Tea', 'Tea', 23000, 21500, '/menu/kopi-kenangan/hazelnut-choco-milk-tea.webp', '#D9822B', 'none', 460),
  ('Chamomile Tea', 'Tea', 17000, 13500, '/menu/kopi-kenangan/chamomile-tea.webp', '#D9822B', 'ice', 470),
  ('Earl Grey Tea', 'Tea', 17000, 13500, '/menu/kopi-kenangan/earl-grey-tea.webp', '#D9822B', 'ice', 480),
  ('Jasmine Green Tea', 'Tea', 17000, 13500, '/menu/kopi-kenangan/jasmine-green-tea.webp', '#D9822B', 'ice', 490),
  ('English Breakfast Tea', 'Tea', 17000, 13500, '/menu/kopi-kenangan/english-breakfast-tea.webp', '#D9822B', 'ice', 500),
  ('Butterscotch Kenangan Frappe', 'Kenangan Frappe', 30000, 22500, '/menu/kopi-kenangan/butterscotch-kenangan-frappe.webp', '#C8A27A', 'none', 510),
  ('Matcha Kenangan Frappe', 'Kenangan Frappe', 32000, 23500, '/menu/kopi-kenangan/matcha-kenangan-frappe.webp', '#C8A27A', 'none', 520),
  ('Kopi Kenangan Mantan Frappe', 'Kenangan Frappe', 27000, 21500, '/menu/kopi-kenangan/kopi-kenangan-mantan-frappe.webp', '#C8A27A', 'none', 530),
  ('Vanilla Kenangan Frappe', 'Kenangan Frappe', 25000, 21500, '/menu/kopi-kenangan/vanilla-kenangan-frappe.webp', '#C8A27A', 'none', 540),
  ('Dutch Choco Kenangan Frappe', 'Kenangan Frappe', 29000, 21000, '/menu/kopi-kenangan/dutch-choco-kenangan-frappe.webp', '#C8A27A', 'none', 550),
  ('Bambang Choco Cheese Toast', 'Kenangan Toast', 17000, 13500, '/menu/kopi-kenangan/bambang-choco-cheese-toast.webp', '#E0A458', 'all', 560),
  ('Adam Ayam Toast', 'Kenangan Toast', 19000, 14500, '/menu/kopi-kenangan/adam-ayam-toast.webp', '#E0A458', 'all', 570),
  ('Wahyu Sapi Toast', 'Kenangan Toast', 19000, 14500, '/menu/kopi-kenangan/wahyu-sapi-toast.webp', '#E0A458', 'all', 580),
  ('Donut Almond', 'Bakery', 13000, 10000, '/menu/kopi-kenangan/donut-almond.webp', '#D9A066', 'all', 590),
  ('Salt Bread Choco Butter', 'Bakery', 11000, 9500, '/menu/kopi-kenangan/salt-bread-choco-butter.webp', '#D9A066', 'all', 600),
  ('Roti Coklat Klasik', 'Bakery', 9000, 8000, '/menu/kopi-kenangan/roti-coklat-klasik.webp', '#D9A066', 'all', 610),
  ('Roti Susu Manis', 'Bakery', 10000, 8500, '/menu/kopi-kenangan/roti-susu-manis.webp', '#D9A066', 'all', 620),
  ('Roti Keju Manis', 'Bakery', 13000, 10000, '/menu/kopi-kenangan/roti-keju-manis.webp', '#D9A066', 'all', 630),
  ('Roti Srikaya', 'Bakery', 15000, 12500, '/menu/kopi-kenangan/roti-srikaya.webp', '#D9A066', 'all', 640),
  ('Vanilla Choux Puff', 'Bakery', 12000, 10000, '/menu/kopi-kenangan/vanilla-choux-puff.webp', '#D9A066', 'all', 650),
  ('Strawberry Choux Puff', 'Bakery', 12000, 10000, '/menu/kopi-kenangan/strawberry-choux-puff.webp', '#D9A066', 'all', 660),
  ('Chocolate Choux Puff', 'Bakery', 12000, 9500, '/menu/kopi-kenangan/chocolate-choux-puff.webp', '#D9A066', 'all', 670),
  ('Salt Bread Original', 'Bakery', 11000, 9000, '/menu/kopi-kenangan/salt-bread-original.webp', '#D9A066', 'all', 680),
  ('Double Choco Bagel', 'Bakery', 18000, 14500, '/menu/kopi-kenangan/double-choco-bagel.webp', '#D9A066', 'all', 690),
  ('Butter Croissant', 'Bakery', 15000, 12000, '/menu/kopi-kenangan/butter-croissant.webp', '#D9A066', 'all', 700),
  ('Chocolate Croissant', 'Bakery', 19000, 14500, '/menu/kopi-kenangan/chocolate-croissant.webp', '#D9A066', 'all', 710),
  ('Chocolate Donut', 'Bakery', 13000, 10000, '/menu/kopi-kenangan/chocolate-donut.webp', '#D9A066', 'all', 720),
  ('Sugar Donut', 'Bakery', 10000, 8500, '/menu/kopi-kenangan/sugar-donut.webp', '#D9A066', 'all', 730),
  ('Classic Peanut Butter Panini', 'Bakery', 17000, 13500, '/menu/kopi-kenangan/classic-peanut-butter-panini.webp', '#D9A066', 'all', 740),
  ('Choco Peanut Butter Panini', 'Bakery', 19000, 14500, '/menu/kopi-kenangan/choco-peanut-butter-panini.webp', '#D9A066', 'all', 750),
  ('Strawberry Peanut Butter Panini', 'Bakery', 19000, 14500, '/menu/kopi-kenangan/strawberry-peanut-butter-panini.webp', '#D9A066', 'all', 760),
  ('Beef & Cheese Jalapeño Bagel', 'Bakery', 20000, 15500, '/menu/kopi-kenangan/beef-cheese-jalapeno-bagel.webp', '#D9A066', 'all', 770),
  ('Triple Cheese Bagel', 'Bakery', 18000, 14500, '/menu/kopi-kenangan/triple-cheese-bagel.webp', '#D9A066', 'all', 780),
  ('Cheese Cream Long Bread', 'Bakery', 14000, 12000, '/menu/kopi-kenangan/cheese-cream-long-bread.webp', '#D9A066', 'all', 790),
  ('Vanilla Cream Long Bread', 'Bakery', 13000, 10000, '/menu/kopi-kenangan/vanilla-cream-long-bread.webp', '#D9A066', 'all', 800),
  ('Choco Cream Long Bread', 'Bakery', 14000, 12000, '/menu/kopi-kenangan/choco-cream-long-bread.webp', '#D9A066', 'all', 810),
  ('Choco Chip Cookies', 'Cookies & Cake', 14000, 11500, '/menu/kopi-kenangan/choco-chip-cookies.webp', '#9C6B4E', 'all', 820),
  ('Friend Chip Cookie', 'Cookies & Cake', 17000, 12500, '/menu/kopi-kenangan/friend-chip-cookie.webp', '#9C6B4E', 'all', 830),
  ('Sweet Honey Soft Baked Cookie', 'Cookies & Cake', 17000, 13500, '/menu/kopi-kenangan/sweet-honey-soft-baked-cookie.webp', '#9C6B4E', 'all', 840),
  ('Oatmeal Raisin Soft Baked Cookie', 'Cookies & Cake', 18000, 14500, '/menu/kopi-kenangan/oatmeal-raisin-soft-baked-cookie.webp', '#9C6B4E', 'all', 850),
  ('Bananachoco Soft Baked Cookie', 'Cookies & Cake', 18000, 14500, '/menu/kopi-kenangan/bananachoco-soft-baked-cookie.webp', '#9C6B4E', 'all', 860),
  ('Strawberry Cheesycake', 'Cookies & Cake', 19000, 14500, '/menu/kopi-kenangan/strawberry-cheesycake.webp', '#9C6B4E', 'all', 870),
  ('Cookies n'' Cream Cheesycake', 'Cookies & Cake', 19000, 14500, '/menu/kopi-kenangan/cookies-n-cream-cheesycake.webp', '#9C6B4E', 'all', 880);

-- Perbarui menu yang sudah ada (cocok nama)
update public.products p set
  category_id     = c.id,
  price           = m.promo_price,
  reference_price = m.ref_price,
  image_url       = m.image_url,
  art_color       = m.art_color,
  is_sample       = false,
  is_active       = true,
  sort_order      = m.sort_order,
  updated_at      = now()
from _kk_menu m
join public.brands b on b.slug = 'kopi-kenangan'
join public.product_categories c on c.brand_id = b.id and c.name = m.category
where p.brand_id = b.id and lower(p.name) = lower(m.name);

-- Tambah menu baru
insert into public.products (brand_id, category_id, name, image_url, price, reference_price, is_active, is_sample, art_color, sort_order)
select b.id, c.id, m.name, m.image_url, m.promo_price, m.ref_price, true, false, m.art_color, m.sort_order
from _kk_menu m
join public.brands b on b.slug = 'kopi-kenangan'
join public.product_categories c on c.brand_id = b.id and c.name = m.category
where not exists (select 1 from public.products p where p.brand_id = b.id and lower(p.name) = lower(m.name));

-- Makanan (toast, roti, kue): tanpa pilihan ukuran/gula/es
update public.products p set excluded_group_ids = coalesce((select array_agg(g.id) from public.variant_groups g where g.brand_id = p.brand_id), '{}')
from _kk_menu m join public.brands b on b.slug = 'kopi-kenangan'
where p.brand_id = b.id and lower(p.name) = lower(m.name) and m.excl = 'all';

-- Teh panas (Chamomile, Earl Grey, Jasmine, English Breakfast): tanpa pilihan es
update public.products p set excluded_group_ids = coalesce((select array_agg(g.id) from public.variant_groups g where g.brand_id = p.brand_id and g.name ilike 'level es%'), '{}')
from _kk_menu m join public.brands b on b.slug = 'kopi-kenangan'
where p.brand_id = b.id and lower(p.name) = lower(m.name) and m.excl = 'ice';

commit;

-- Cek hasil:
-- select c.name kategori, p.name, p.reference_price harga_asli, p.price harga_promo
-- from products p join brands b on b.id = p.brand_id left join product_categories c on c.id = p.category_id
-- where b.slug = 'kopi-kenangan' order by p.sort_order;
