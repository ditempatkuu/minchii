-- =====================================================================
-- OPSI MENU KOPI KENANGAN — Suhu, Ukuran, Biji kopi, Susu, Level gula,
-- Level es, Syrup, Topping (+ espresso shot untuk menu kopi), dan Catatan.
-- Harga tambahan mengikuti contoh tampilan: Large +Rp5.000, Oatside +Rp2.500,
-- Syrup/Saus +Rp6.000, Topping & espresso shot +Rp6.000.
--
-- Jalankan di SQL Editor SETELAH seed.sql dan kopi_kenangan_menu.sql.
-- Aman dijalankan ulang. Ubah harga/pilihan kapan saja lewat admin → Varian.
-- Pilihan mana yang tampil di tiap menu diatur lewat "excluded_group_ids":
--   Coffee           : semua pilihan
--   Non-Coffee, Tea  : Ukuran, Level gula, Level es, Topping (tanpa espresso shot)
--   Kenangan Frappe  : Level gula, Topping
--   Teh panas        : Ukuran, Level gula
--   Toast/Bakery/Cake: tanpa pilihan (hanya Catatan)
-- =====================================================================

begin;

do $$
declare
  b uuid;
  g_suhu uuid; g_ukuran uuid; g_biji uuid; g_susu uuid; g_gula uuid; g_es uuid; g_syrup uuid; g_top uuid;
begin
  select id into b from public.brands where slug = 'kopi-kenangan';
  if b is null then raise exception 'Brand kopi-kenangan belum ada. Jalankan seed.sql dulu.'; end if;

  -- Nama grup & urutan
  update public.variant_groups set name = 'Susu' where brand_id = b and name = 'Pilihan susu';

  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, 'Suhu', 'single', true, 1 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Suhu');
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, 'Biji kopi', 'single', true, 3 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Biji kopi');
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, 'Susu', 'single', true, 4 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Susu');
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, 'Ukuran', 'single', true, 2 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Ukuran');
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, 'Level gula', 'single', true, 5 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Level gula');
  insert into public.variant_groups(brand_id, name, selection, is_required, sort_order)
    select b, 'Level es', 'single', true, 6 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Level es');
  insert into public.variant_groups(brand_id, name, selection, is_required, max_select, sort_order)
    select b, 'Syrup', 'multi', false, null, 7 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Syrup');
  insert into public.variant_groups(brand_id, name, selection, is_required, max_select, sort_order)
    select b, 'Topping', 'multi', false, null, 8 where not exists (select 1 from public.variant_groups where brand_id = b and name = 'Topping');

  update public.variant_groups set sort_order = 1 where brand_id = b and name = 'Suhu';
  update public.variant_groups set sort_order = 2 where brand_id = b and name = 'Ukuran';
  update public.variant_groups set sort_order = 3 where brand_id = b and name = 'Biji kopi';
  update public.variant_groups set sort_order = 4 where brand_id = b and name = 'Susu';
  update public.variant_groups set sort_order = 5 where brand_id = b and name = 'Level gula';
  update public.variant_groups set sort_order = 6 where brand_id = b and name = 'Level es';
  update public.variant_groups set sort_order = 7, selection = 'multi', is_required = false, max_select = null where brand_id = b and name = 'Syrup';
  update public.variant_groups set sort_order = 8, selection = 'multi', is_required = false, max_select = null where brand_id = b and name = 'Topping';
  update public.variant_groups set sort_order = 9 where brand_id = b and name = 'Extra shot';

  select id into g_suhu   from public.variant_groups where brand_id = b and name = 'Suhu';
  select id into g_ukuran from public.variant_groups where brand_id = b and name = 'Ukuran';
  select id into g_biji   from public.variant_groups where brand_id = b and name = 'Biji kopi';
  select id into g_susu   from public.variant_groups where brand_id = b and name = 'Susu';
  select id into g_gula   from public.variant_groups where brand_id = b and name = 'Level gula';
  select id into g_es     from public.variant_groups where brand_id = b and name = 'Level es';
  select id into g_syrup  from public.variant_groups where brand_id = b and name = 'Syrup';
  select id into g_top    from public.variant_groups where brand_id = b and name = 'Topping';

  -- Pilihan umum (product_id NULL = berlaku untuk semua menu yang menampilkan grup ini)
  create temp table _opt (grp uuid, label text, delta int, is_default boolean, so int) on commit drop;
  insert into _opt values
    (g_suhu,'Ice',0,true,1), (g_suhu,'Hot',0,false,2),
    (g_ukuran,'Regular',0,true,1), (g_ukuran,'Large',5000,false,2),
    (g_biji,'Kenangan Blend',0,true,1),
    (g_susu,'Milk',0,true,1), (g_susu,'Oatside',2500,false,2),
    (g_gula,'Normal Sugar',0,true,1), (g_gula,'Less Sugar',0,false,2),
    (g_es,'Normal Ice',0,true,1), (g_es,'Less Ice',0,false,2), (g_es,'No Ice',0,false,3),
    (g_syrup,'Vanilla Syrup',6000,false,1), (g_syrup,'Hazelnut Syrup',6000,false,2), (g_syrup,'Caramel Syrup',6000,false,3),
    (g_syrup,'Salted Caramel Sauce',6000,false,4), (g_syrup,'Butterscotch Sauce',6000,false,5),
    (g_top,'Grass Jelly',6000,false,3), (g_top,'Oreo',6000,false,4), (g_top,'Whipped Cream Vanilla',6000,false,5),
    (g_top,'Caramel Crumble',6000,false,6), (g_top,'Gula Aren',6000,false,7);

  -- Perbarui yang sudah ada (cocok grup + label), tambah yang belum ada
  update public.product_variants v set price_delta = o.delta, is_default = o.is_default, sort_order = o.so, is_active = true
  from _opt o where v.group_id = o.grp and v.product_id is null and v.label = o.label;
  insert into public.product_variants(group_id, label, price_delta, is_default, sort_order)
    select o.grp, o.label, o.delta, o.is_default, o.so from _opt o
    where not exists (select 1 from public.product_variants v where v.group_id = o.grp and v.product_id is null and v.label = o.label);

  -- Label lama di grup gula: "Normal" → "Normal Sugar", "No Sugar" dinonaktifkan
  update public.product_variants set label = 'Normal Sugar' where group_id = g_gula and product_id is null and label = 'Normal'
    and not exists (select 1 from public.product_variants x where x.group_id = g_gula and x.product_id is null and x.label = 'Normal Sugar');
  update public.product_variants set is_active = false where group_id = g_gula and product_id is null and label in ('Normal','No Sugar');
  update public.product_variants set is_active = false where group_id = g_susu and product_id is null and label not in ('Milk','Oatside');
  update public.product_variants set is_active = false where group_id = g_ukuran and product_id is null and label not in ('Regular','Large');

  -- Espresso shot: hanya untuk menu kategori Coffee (tampil di grup Topping, paling atas)
  insert into public.product_variants(group_id, product_id, label, price_delta, is_default, sort_order)
    select g_top, p.id, s.label, 6000, false, s.so
    from public.products p
    join public.product_categories c on c.id = p.category_id and c.name = 'Coffee'
    cross join (values ('Espresso Shot Kenangan Blend',1), ('Espresso Shot Juwara Beans',2)) as s(label, so)
    where p.brand_id = b
      and not exists (select 1 from public.product_variants v where v.group_id = g_top and v.product_id = p.id and v.label = s.label);
  update public.product_variants set price_delta = 6000, is_active = true
    where group_id = g_top and product_id is not null and label in ('Espresso Shot Kenangan Blend','Espresso Shot Juwara Beans');

  -- Pilihan apa yang disembunyikan per menu
  update public.products p set excluded_group_ids = coalesce((
    select array_agg(g.id) from public.variant_groups g
    where g.brand_id = p.brand_id and (
      (c.name in ('Toast','Kenangan Toast','Bakery','Cookies & Cake'))
      or (c.name in ('Non-Coffee','Tea') and p.name not in ('Chamomile Tea','Earl Grey Tea','Jasmine Green Tea','English Breakfast Tea')
          and g.name in ('Suhu','Biji kopi','Susu','Syrup','Extra shot'))
      or (p.name in ('Chamomile Tea','Earl Grey Tea','Jasmine Green Tea','English Breakfast Tea')
          and g.name in ('Suhu','Biji kopi','Susu','Level es','Syrup','Topping','Extra shot'))
      or (c.name = 'Kenangan Frappe' and g.name in ('Suhu','Ukuran','Biji kopi','Susu','Level es','Syrup','Extra shot'))
      or (c.name = 'Coffee' and g.name in ('Extra shot'))
    )), '{}')
  from public.product_categories c
  where c.id = p.category_id and c.brand_id = p.brand_id and p.brand_id = b;
end $$;

commit;

-- Cek hasil:
-- select g.name grup, g.selection, v.label, v.price_delta, v.product_id is not null khusus_menu
-- from variant_groups g join product_variants v on v.group_id = g.id
-- where g.brand_id = (select id from brands where slug='kopi-kenangan') and v.is_active order by g.sort_order, v.sort_order;
