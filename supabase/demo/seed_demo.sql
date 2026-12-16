-- =====================================================================
-- MINCHII — DATA DEMO (HANYA UNTUK TESTING / STAGING)
-- ⚠️  JANGAN dijalankan di database production.
-- Semua outlet bernama "DEMO …", semua produk is_sample = true, harga fiktif.
-- Jalankan setelah migrasi 0001–0009 + seed.sql.
-- =====================================================================
do $$
declare
  b record; c record; o uuid; k int; g uuid;
begin
  for b in select * from public.brands where is_active loop
    -- opsi tambahan untuk grup kosong (demo)
    select id into g from public.variant_groups where brand_id = b.id and name = 'Pilihan susu';
    if g is not null and not exists (select 1 from public.product_variants where group_id = g) then
      insert into public.product_variants(group_id,label,price_delta,sort_order) values (g,'Fresh milk',0,1),(g,'Oat milk',5000,2);
    end if;
    select id into g from public.variant_groups where brand_id = b.id and name = 'Topping';
    if g is not null and not exists (select 1 from public.product_variants where group_id = g) then
      insert into public.product_variants(group_id,label,price_delta,sort_order) values (g,'Boba',3000,1),(g,'Grass Jelly',3000,2),(g,'Cheese Foam',5000,3);
    end if;
    select id into g from public.variant_groups where brand_id = b.id and name = 'Extra shot';
    if g is not null and not exists (select 1 from public.product_variants where group_id = g) then
      insert into public.product_variants(group_id,label,price_delta,sort_order) values (g,'+1 shot espresso',5000,1);
    end if;

    if not exists (select 1 from public.products where brand_id = b.id) then
      k := b.sort_order * 1000;
      insert into public.products(brand_id, category_id, name, description, price, reference_price, is_sample, is_popular, art_color, sort_order)
      select b.id, (select id from public.product_categories where brand_id = b.id and name = x.cat), x.name, x.descr || ' (DEMO)',
             x.price + k, case when b.price_cap_enabled then x.price + k end, true, x.pop, x.art, x.ord
      from (values ('Coffee','Es Kopi Susu','Kopi susu klasik',16000,true,'#C8A27A',1),
                   ('Coffee','Kopi Susu Gula Aren','Kopi susu gula aren',18000,false,'#B8875A',2),
                   ('Coffee','Americano','Espresso dan air',13000,false,'#6B4A3A',3),
                   ('Non-Coffee','Matcha Latte','Matcha dengan susu',19000,true,'#9CC59A',4),
                   ('Non-Coffee','Red Velvet Latte','Red velvet susu',19000,false,'#D46A7E',5),
                   ('Tea','Lemon Tea','Teh lemon segar',11000,false,'#F5D76E',6),
                   ('Tea','Jasmine Milk Tea','Teh melati susu',15000,false,'#E9C99B',7)) as x(cat,name,descr,price,pop,art,ord);
    end if;

    for c in select * from (values ('Jawa Barat','Depok','Beji','Jl. Margonda Raya (DEMO)', -6.3712, 106.8317),
                                   ('Jawa Barat','Kota Bogor','Bogor Tengah','Jl. Pajajaran (DEMO)', -6.5950, 106.8060),
                                   ('DKI Jakarta','Jakarta Selatan','Kebayoran Baru','Jl. Senopati (DEMO)', -6.2297, 106.8090)) as t(prov,city,dist,addr,lat,lng)
    loop
      if not exists (select 1 from public.outlets where brand_id = b.id and city = c.city) then
        insert into public.outlets(brand_id, name, province, city, district, address, latitude, longitude, accepts_pickup, accepts_delivery,
                                   operating_hours, sort_order)
        values (b.id, 'DEMO ' || coalesce(b.short_name, b.name) || ' ' || c.dist, c.prov, c.city, c.dist, c.addr, c.lat, c.lng, true, true,
                '{"1":{"open":"07:00","close":"22:00","closed":false},"2":{"open":"07:00","close":"22:00","closed":false},"3":{"open":"07:00","close":"22:00","closed":false},"4":{"open":"07:00","close":"22:00","closed":false},"5":{"open":"07:00","close":"22:00","closed":false},"6":{"open":"07:00","close":"22:00","closed":false},"7":{"open":"07:00","close":"22:00","closed":false}}',
                1)
        returning id into o;
        insert into public.shipping_fees(outlet_id, city, district, fee, eta_minutes) values (o, c.city, null, 8000, 30);
        if c.city = 'Depok' then insert into public.shipping_fees(outlet_id, city, district, fee, eta_minutes) values (o, 'Kota Bogor', null, 18000, 60); end if;
      end if;
    end loop;
  end loop;
end $$;

insert into public.fee_rules(name, service_fee_per_cup, is_active) select 'DEMO biaya jasa umum', 2000, true
where not exists (select 1 from public.fee_rules where name = 'DEMO biaya jasa umum');
insert into public.fee_rules(name, fulfillment, extra_fee, extra_fee_label, is_active) select 'DEMO biaya kemasan delivery', 'delivery', 1000, 'Kemasan', true
where not exists (select 1 from public.fee_rules where name = 'DEMO biaya kemasan delivery');
insert into public.promotions (code, title, description, discount_type, discount_value, max_discount, min_purchase, is_active, show_on_home)
values ('MINCHII10', 'DEMO: Diskon 10% kode MINCHII10', 'Maks. Rp10.000, min. belanja Rp40.000 (promo demo).', 'percent', 10, 10000, 40000, true, true)
on conflict (code) do nothing;
update public.store_settings set online_payment_enabled = false where id = 1; -- semua pembayaran via WhatsApp (dikonfirmasi admin)
