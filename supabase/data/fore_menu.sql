-- =====================================================================
-- MENU FORE COFFEE — 79 menu dalam 12 kategori, urutan kategori & menu sesuai
-- halaman jasdornugraha.developerngantuk.my.id/fore (dibaca 10 Desember 2026).
--   reference_price = harga asli → tampil DICORET
--   price           = harga promo (harga yang dibayar pelanggan)
-- Catatan: foto menu belum ikut (tidak bisa diunduh dari sini) → tampil ilustrasi warna.
--          Isi foto lewat Admin → Katalog → Edit.
-- Pilihan (ukuran, gula, es, dll.) belum dipetakan: urutan opsi dari situs belum terbaca.
--   Sementara memakai grup varian bawaan brand; menu Fore Deli tanpa pilihan.
--
-- Jalankan di SQL Editor SETELAH seed.sql dan migrasi 0011. Aman diulang (cocok nama).
-- =====================================================================
begin;

insert into public.product_categories (brand_id, name, sort_order)
select b.id, v.name, v.so from public.brands b, (values
  ('Cheesy Blast', 1),
  ('Favorite Choice', 2),
  ('Fore Signature', 3),
  ('Coffee', 4),
  ('Americano Series', 5),
  ('Non Coffee', 6),
  ('Fore Junior', 7),
  ('FOREveryone 1L', 8),
  ('Fore Deli', 9),
  ('Ice Blended', 10),
  ('Refresher', 11),
  ('Tea', 12)
) as v(name, so) where b.slug = 'fore-coffee'
on conflict (brand_id, name) do update set sort_order = excluded.sort_order;

create temp table _fr (name text, category text, ref_price int, promo_price int, excl text, sort_order int) on commit drop;
insert into _fr values
  ('Berry Choco Cheese', 'Cheesy Blast', 33000, 26400, 'none', 10),
  ('Cheese Macchiato', 'Cheesy Blast', 31000, 24800, 'none', 20),
  ('Salted Spanish Latte', 'Favorite Choice', 27000, 21600, 'none', 30),
  ('Sunrise Mont-Black', 'Favorite Choice', 29000, 23200, 'none', 40),
  ('Starrycano', 'Favorite Choice', 29000, 23200, 'none', 50),
  ('Butter Fudge Latte', 'Favorite Choice', 27000, 21600, 'none', 60),
  ('Kopi Dari Tani', 'Fore Signature', 25000, 20000, 'none', 70),
  ('Butterscotch Sea Salt Latte', 'Fore Signature', 33000, 26400, 'none', 80),
  ('Buttercream Latte', 'Fore Signature', 33000, 26400, 'none', 90),
  ('Aren Latte', 'Fore Signature', 29000, 23200, 'none', 100),
  ('Pandan Latte', 'Fore Signature', 29000, 23200, 'none', 110),
  ('Dirty Matchapresso', 'Coffee', 31000, 24800, 'none', 120),
  ('Malty Latte', 'Coffee', 27000, 21600, 'none', 130),
  ('Bumi Latte', 'Coffee', 25000, 20000, 'none', 140),
  ('Cappuccino', 'Coffee', 29000, 23200, 'none', 150),
  ('Double Iced Shaken Latte', 'Coffee', 33000, 26400, 'none', 160),
  ('Café Latte', 'Coffee', 29000, 23200, 'none', 170),
  ('Nutty Oat Latte', 'Coffee', 39000, 31200, 'none', 180),
  ('Buttercream Tiramisu Latte', 'Coffee', 34000, 27200, 'none', 190),
  ('Espresso', 'Coffee', 21000, 16800, 'none', 200),
  ('Caramel Praline Macchiato', 'Coffee', 34000, 27200, 'none', 210),
  ('Americano', 'Americano Series', 23000, 18400, 'none', 220),
  ('Manuka Americano', 'Americano Series', 29000, 23200, 'none', 230),
  ('Triple Peach Americano', 'Americano Series', 29000, 23200, 'none', 240),
  ('Berry Manuka Americano', 'Americano Series', 31000, 24800, 'none', 250),
  ('Matcha Butter Salt Cream', 'Non Coffee', 31000, 24800, 'none', 260),
  ('Dark Chocolate', 'Non Coffee', 34000, 27200, 'none', 270),
  ('Almond Choco', 'Non Coffee', 39000, 31200, 'none', 280),
  ('Matcha Green Tea', 'Non Coffee', 34000, 27200, 'none', 290),
  ('Classic Milo', 'Non Coffee', 25000, 20000, 'none', 300),
  ('Biscuit Milky Cheese', 'Fore Junior', 29000, 23200, 'none', 310),
  ('Choco Cookie Shake', 'Fore Junior', 29000, 23200, 'none', 320),
  ('Butterscotch Milk Crumble', 'Fore Junior', 29000, 23200, 'none', 330),
  ('Vanilla O Crumbs', 'Fore Junior', 29000, 23200, 'none', 340),
  ('Choco Caramel Cloud', 'Fore Junior', 29000, 23200, 'none', 350),
  ('Berry Choco Cheese 1L', 'FOREveryone 1L', 139000, 111200, 'none', 360),
  ('Cheese Macchiato 1L', 'FOREveryone 1L', 129000, 103200, 'none', 370),
  ('Salted Spanish Latte 1L', 'FOREveryone 1L', 99000, 79200, 'none', 380),
  ('Coco Peach Fusion 1L', 'FOREveryone 1L', 89000, 71200, 'none', 390),
  ('Kopi Dari Tani 1L', 'FOREveryone 1L', 89000, 71200, 'none', 400),
  ('Bumi Latte 1L', 'FOREveryone 1L', 89000, 71200, 'none', 410),
  ('Dark Chocolate 1L', 'FOREveryone 1L', 109000, 87200, 'none', 420),
  ('Butterscotch Sea Salt Latte 1L', 'FOREveryone 1L', 129000, 103200, 'none', 430),
  ('Aren Latte 1L', 'FOREveryone 1L', 99000, 79200, 'none', 440),
  ('Caramel Praline Macchiato 1L', 'FOREveryone 1L', 109000, 87200, 'none', 450),
  ('Pandan Latte 1L', 'FOREveryone 1L', 99000, 79200, 'none', 460),
  ('Café Latte 1L', 'FOREveryone 1L', 99000, 79200, 'none', 470),
  ('Nutty Oat Latte 1L', 'FOREveryone 1L', 139000, 111200, 'none', 480),
  ('Almond Choco 1L', 'FOREveryone 1L', 139000, 111200, 'none', 490),
  ('Matcha Green Tea 1L', 'FOREveryone 1L', 109000, 87200, 'none', 500),
  ('Salt Bread', 'Fore Deli', 19000, 15200, 'all', 510),
  ('Beef & Omelette Toast', 'Fore Deli', 36000, 28800, 'all', 520),
  ('Mushroom Truffle Sandwich', 'Fore Deli', 42000, 33600, 'all', 530),
  ('Roll Cake Cheese Pandan', 'Fore Deli', 27000, 21600, 'all', 540),
  ('Roll Cake Peanut Butter & Jam', 'Fore Deli', 27000, 21600, 'all', 550),
  ('Roll Cake Mocha', 'Fore Deli', 27000, 21600, 'all', 560),
  ('Beef Mentai Sandwich', 'Fore Deli', 39000, 31200, 'all', 570),
  ('Cheesy Tuna Sandwich', 'Fore Deli', 39000, 31200, 'all', 580),
  ('Chicken Teriyaki Sandwich', 'Fore Deli', 39000, 31200, 'all', 590),
  ('Smoked Beef & Cheese Sandwich', 'Fore Deli', 39000, 31200, 'all', 600),
  ('Blueberry Cheese Muffin', 'Fore Deli', 36000, 28800, 'all', 610),
  ('Choco Melt Muffin', 'Fore Deli', 36000, 28800, 'all', 620),
  ('Triple Cheese Danish', 'Fore Deli', 36000, 28800, 'all', 630),
  ('Almond Croissant', 'Fore Deli', 36000, 28800, 'all', 640),
  ('Banana Chocolate Cake', 'Fore Deli', 27000, 21600, 'all', 650),
  ('Butter Croissant', 'Fore Deli', 24000, 19200, 'all', 660),
  ('Kouign-Amann', 'Fore Deli', 29000, 23200, 'all', 670),
  ('Pain au Chocolat', 'Fore Deli', 29000, 23200, 'all', 680),
  ('Caramel Praline Coffee Ice Blended', 'Ice Blended', 34000, 27200, 'none', 690),
  ('Matcha Ice Blended', 'Ice Blended', 34000, 27200, 'none', 700),
  ('Strawberry Ice Blended', 'Ice Blended', 34000, 27200, 'none', 710),
  ('Chocolate Ice Blended', 'Ice Blended', 37000, 29600, 'none', 720),
  ('Hibiscus Lychee Peach Yakult', 'Refresher', 29000, 23200, 'none', 730),
  ('Sunny Citrus Jasmine', 'Refresher', 31000, 24800, 'none', 740),
  ('Coco Peach Fusion', 'Refresher', 29000, 23200, 'none', 750),
  ('English Breakfast', 'Tea', 29000, 23200, 'none', 760),
  ('Green Tea Jasmine', 'Tea', 29000, 23200, 'none', 770),
  ('Pure Chamomile', 'Tea', 29000, 23200, 'none', 780),
  ('Green Tea Mint', 'Tea', 29000, 23200, 'none', 790);

update public.products p set category_id = c.id, price = m.promo_price, reference_price = m.ref_price,
  is_sample = false, is_active = true, sort_order = m.sort_order, updated_at = now()
from _fr m join public.brands b on b.slug = 'fore-coffee'
join public.product_categories c on c.brand_id = b.id and c.name = m.category
where p.brand_id = b.id and lower(p.name) = lower(m.name);

insert into public.products (brand_id, category_id, name, price, reference_price, is_active, is_sample, art_color, sort_order)
select b.id, c.id, m.name, m.promo_price, m.ref_price, true, false,
       case m.category when 'Fore Deli' then '#D9A066' when 'Tea' then '#9DB8A0' when 'Refresher' then '#E8A0B4' else '#7FB3A6' end, m.sort_order
from _fr m join public.brands b on b.slug = 'fore-coffee'
join public.product_categories c on c.brand_id = b.id and c.name = m.category
where not exists (select 1 from public.products p where p.brand_id = b.id and lower(p.name) = lower(m.name));

update public.products p set excluded_group_ids = coalesce((select array_agg(g.id) from public.variant_groups g where g.brand_id = p.brand_id), '{}')
from _fr m join public.brands b on b.slug = 'fore-coffee'
where p.brand_id = b.id and lower(p.name) = lower(m.name) and m.excl = 'all';

commit;
