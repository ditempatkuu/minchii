-- =====================================================================
-- minchii! coffe — DATA AWAL / CONTOH
-- SEMUA produk & harga di bawah adalah DATA CONTOH (is_sample = true),
-- bukan harga resmi brand. Ganti lewat dashboard admin sebelum dipakai.
-- Harga Tomoro wajib diisi dari PDF promo Tomoro (kolom reference_price
-- = batas atas harga; harga jual tidak boleh melebihinya).
-- =====================================================================

insert into public.store_settings (id, operating_hours, payment_instructions, pickup_info,
  checkout_message_template, terms, warranty_info, faq)
values (1,
  '{"1":{"open":"08:00","close":"21:00","closed":false},
    "2":{"open":"08:00","close":"21:00","closed":false},
    "3":{"open":"08:00","close":"21:00","closed":false},
    "4":{"open":"08:00","close":"21:00","closed":false},
    "5":{"open":"08:00","close":"21:00","closed":false},
    "6":{"open":"09:00","close":"21:00","closed":false},
    "7":{"open":"09:00","close":"20:00","closed":false}}'::jsonb,
  E'1. Scan QRIS di atas pakai e-wallet / m-banking apa saja.\n2. Bayar sesuai TOTAL persis (sampai digit terakhir).\n3. Screenshot bukti pembayaran.\n4. Tekan tombol "Kirim Bukti via WhatsApp" dan lampirkan screenshot-nya.\n5. Tunggu admin memverifikasi — status pesanan akan berubah otomatis di halaman ini.',
  'Pesanan diambil di outlet yang kamu pilih sesuai jadwal. Tunjukkan nomor order & nomor antrean ke admin/driver ya.',
  E'Halo minchii! coffe ♡\n\nAku mau konfirmasi pesanan:\n\nOrder ID: {order_id}\nNama: {nama}\nPesanan:\n{pesanan}\nTotal: {total}\nPickup: {pickup}\nLokasi: {lokasi}\n\nAku sudah melakukan pembayaran melalui QRIS.\n\nBerikut bukti pembayarannya. Terima kasih!',
  E'Pesanan dianggap sah setelah pembayaran diterima dan dikonfirmasi admin melalui WhatsApp.\nPesanan yang sudah mulai diproses tidak dapat dibatalkan.\nHarga dan ketersediaan menu mengikuti informasi dari brand asal dan dapat berubah.\nPickup dilakukan sesuai jadwal yang dipilih.\nPelanggan bertanggung jawab memastikan informasi pickup yang diberikan sudah benar.\nminchii! coffe adalah jasa pemesanan independen dan bukan bagian resmi dari brand mana pun yang tercantum.',
  'Jika minuman yang kamu terima tidak sesuai pesanan (salah menu/varian), hubungi admin via WhatsApp maksimal 1 jam setelah pickup dengan foto minuman & nomor order. Kami bantu cek dan carikan solusi ♡',
  '[
    {"q":"Bagaimana cara memesan?","a":"Pilih brand → pilih menu & varian → masukkan keranjang → checkout. Setelah itu bayar lewat QRIS dan kirim bukti pembayaran via WhatsApp."},
    {"q":"Apakah bisa memesan dari beberapa brand?","a":"Bisa! Satu keranjang boleh berisi beberapa brand. Kamu tetap dapat satu nomor order, dan tiap brand mendapat nomor antrean sendiri (misalnya A012 untuk Tomoro dan C004 untuk Mixue)."},
    {"q":"Bagaimana cara pembayaran?","a":"Pembayaran memakai QRIS. Scan QRIS yang muncul setelah checkout, bayar sesuai total, lalu kirim bukti pembayaran lewat tombol WhatsApp. Admin memverifikasi secara manual."},
    {"q":"Apakah bisa pickup terjadwal?","a":"Bisa. Saat checkout pilih “Jadwalkan pickup” lalu tentukan jam pengambilan (minimal 15 menit dari sekarang, maksimal 3 hari ke depan)."},
    {"q":"Bagaimana cara melihat nomor antrean?","a":"Nomor antrean dibuat setelah pembayaran dikonfirmasi admin. Kamu bisa melihatnya di halaman Lacak Pesanan. Papan antrean tiap brand juga tampil di beranda."},
    {"q":"Bagaimana cara melacak pesanan?","a":"Buka menu Lacak, masukkan nomor order dan 4 digit terakhir nomor WhatsApp yang kamu pakai saat checkout. Status diperbarui secara real-time."},
    {"q":"Apakah pesanan bisa dibatalkan?","a":"Pesanan yang belum diproses bisa dibatalkan dengan menghubungi admin via WhatsApp. Pesanan yang sudah mulai diproses tidak dapat dibatalkan."}
  ]'::jsonb)
on conflict (id) do nothing;

-- ---------- Brand ----------
insert into public.brands (slug, name, short_name, tagline, description, color, queue_prefix, sort_order, price_cap_enabled) values
 ('tomoro-coffee','Tomoro Coffee','Tomoro','Kopi harian favorit','Pesan menu Tomoro Coffee lewat minchii! — harga mengikuti daftar promo Tomoro.','#E8A87C','A',1,true),
 ('chagee','Chagee','Chagee','Milk tea ala tea house','Teh susu dan teh buah dengan pilihan gula & es.','#9DB8A0','B',2,false),
 ('mixue','Mixue','Mixue','Es krim & teh segar','Minuman segar dan es krim yang ramah di kantong.','#F28B9B','C',3,false),
 ('fore-coffee','Fore Coffee','Fore','Kopi segar setiap hari','Pilihan kopi susu, americano, dan non-coffee.','#7FB3A6','D',4,false),
 ('janji-jiwa','Janji Jiwa','Janji Jiwa','Kopi susu kekinian','Kopi susu dan minuman non-kopi untuk temani harimu.','#B79A86','E',5,false),
 ('kopi-kenangan','Kopi Kenangan','Kenangan','Kopi susu andalan','Kopi, teh, dan minuman manis favorit banyak orang.','#C9A0DC','F',6,false)
on conflict (slug) do nothing;

-- ---------- Kategori, varian, produk contoh ----------
do $$
declare
  b record; c_cof uuid; c_non uuid; c_tea uuid; g uuid;
  k int;
begin
  for b in select * from public.brands loop
    insert into public.product_categories(brand_id, name, sort_order) values (b.id, 'Coffee', 1) on conflict do nothing;
    insert into public.product_categories(brand_id, name, sort_order) values (b.id, 'Non-Coffee', 2) on conflict do nothing;
    insert into public.product_categories(brand_id, name, sort_order) values (b.id, 'Tea', 3) on conflict do nothing;
    select id into c_cof from public.product_categories where brand_id = b.id and name = 'Coffee';
    select id into c_non from public.product_categories where brand_id = b.id and name = 'Non-Coffee';
    select id into c_tea from public.product_categories where brand_id = b.id and name = 'Tea';

    if exists (select 1 from public.variant_groups where brand_id = b.id) then continue; end if;

    if b.slug = 'tomoro-coffee' then
      -- Khusus Tomoro: Ukuran Small; Gula Normal / Less
      insert into public.variant_groups(brand_id, name, selection, is_required, sort_order) values (b.id,'Ukuran','single',true,1) returning id into g;
      insert into public.product_variants(group_id,label,price_delta,is_default,sort_order) values (g,'Small',0,true,1);
      insert into public.variant_groups(brand_id, name, selection, is_required, sort_order) values (b.id,'Gula','single',true,2) returning id into g;
      insert into public.product_variants(group_id,label,price_delta,is_default,sort_order) values (g,'Normal',0,true,1),(g,'Less',0,false,2);

      insert into public.products(brand_id,category_id,name,description,price,reference_price,is_sample,is_popular,art_color,sort_order) values
       (b.id,c_cof,'Es Kopi Susu Aren','Kopi susu dengan gula aren. (data contoh)',15000,15000,true,true,'#C8A27A',1),
       (b.id,c_cof,'Americano','Espresso dan air, segar tanpa susu. (data contoh)',13000,13000,true,false,'#6B4A3A',2),
       (b.id,c_cof,'Caramel Latte','Latte dengan sirup karamel. (data contoh)',18000,18000,true,false,'#D9A066',3),
       (b.id,c_non,'Matcha Latte','Matcha dengan susu segar. (data contoh)',18000,18000,true,true,'#9CC59A',4),
       (b.id,c_non,'Chocolate','Cokelat susu creamy. (data contoh)',16000,16000,true,false,'#7A4E3A',5),
       (b.id,c_tea,'Lychee Tea','Teh dengan rasa leci. (data contoh)',14000,14000,true,false,'#F3C1C9',6);
    else
      insert into public.variant_groups(brand_id, name, selection, is_required, sort_order) values (b.id,'Ukuran','single',true,1) returning id into g;
      insert into public.product_variants(group_id,label,price_delta,is_default,sort_order) values (g,'Regular',0,true,1),(g,'Large',4000,false,2);
      insert into public.variant_groups(brand_id, name, selection, is_required, sort_order) values (b.id,'Gula','single',true,2) returning id into g;
      insert into public.product_variants(group_id,label,price_delta,is_default,sort_order) values (g,'Normal',0,true,1),(g,'Less Sugar',0,false,2),(g,'No Sugar',0,false,3);
      insert into public.variant_groups(brand_id, name, selection, is_required, sort_order) values (b.id,'Es','single',true,3) returning id into g;
      insert into public.product_variants(group_id,label,price_delta,is_default,sort_order) values (g,'Normal Ice',0,true,1),(g,'Less Ice',0,false,2),(g,'No Ice',0,false,3);
      insert into public.variant_groups(brand_id, name, selection, is_required, max_select, sort_order) values (b.id,'Topping','multi',false,3,4) returning id into g;
      insert into public.product_variants(group_id,label,price_delta,sort_order) values (g,'Boba',3000,1),(g,'Grass Jelly',3000,2),(g,'Cheese Foam',5000,3),(g,'Extra Shot',5000,4);

      k := b.sort_order * 1000;
      insert into public.products(brand_id,category_id,name,description,price,is_sample,is_popular,art_color,sort_order) values
       (b.id,c_cof,'Es Kopi Susu','Kopi susu klasik. (data contoh)',18000+k,true,b.sort_order in (2,4),'#C8A27A',1),
       (b.id,c_cof,'Kopi Susu Gula Aren','Kopi susu dengan gula aren. (data contoh)',20000+k,true,b.sort_order in (5,6),'#B8875A',2),
       (b.id,c_cof,'Americano','Espresso dan air. (data contoh)',15000+k,true,false,'#6B4A3A',3),
       (b.id,c_non,'Red Velvet Latte','Red velvet susu. (data contoh)',20000+k,true,b.sort_order = 3,'#D46A7E',4),
       (b.id,c_non,'Matcha Latte','Matcha dengan susu. (data contoh)',21000+k,true,false,'#9CC59A',5),
       (b.id,c_tea,'Jasmine Milk Tea','Teh melati dengan susu. (data contoh)',17000+k,true,b.sort_order = 2,'#E9C99B',6),
       (b.id,c_tea,'Lemon Tea','Teh lemon segar. (data contoh)',12000+k,true,false,'#F5D76E',7);
    end if;

    insert into public.pickup_locations(brand_id, name, address, notes, sort_order)
    values (b.id, 'Outlet ' || b.name || ' (contoh)', 'Alamat outlet diatur dari Dashboard Admin → Pengaturan → Lokasi Pickup',
            'Data contoh — ganti dengan outlet sebenarnya', b.sort_order);
  end loop;
end $$;

-- ---------- Promo contoh ----------
insert into public.promotions (code, title, description, discount_type, discount_value, max_discount, min_purchase, is_active, show_on_home)
values ('MINCHII10', 'Diskon 10% pakai kode MINCHII10', 'Maks. potongan Rp10.000, minimal belanja Rp40.000 (promo contoh).', 'percent', 10, 10000, 40000, true, true)
on conflict (code) do nothing;

insert into public.promotions (code, title, description, discount_type, discount_value, min_purchase, is_active, show_on_home)
select null, 'Hemat Rp2.000 tiap belanja Rp50.000', 'Otomatis tanpa kode (promo contoh, nonaktif).', 'nominal', 2000, 50000, false, true
where not exists (select 1 from public.promotions where code is null);
