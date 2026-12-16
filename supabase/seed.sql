-- =====================================================================
-- MINCHII — DATA AWAL (production)
-- Hanya berisi pengaturan toko, 5 brand tahap pertama, kategori & struktur
-- customisasi bawaan. TIDAK ada outlet, menu, harga, pass, atau password
-- yang dikarang: semuanya diisi admin lewat dashboard dari sumber resmi.
-- Untuk mencoba-coba di lingkungan TEST, lihat supabase/demo/seed_demo.sql.
-- =====================================================================

insert into public.store_settings (id, operating_hours, payment_instructions, pickup_info,
  checkout_message_template, terms, warranty_info, faq, store_name, tagline)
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
  E'Halo MINCHII ♡\n\nAku mau konfirmasi pesanan:\n\nOrder ID: {order_id}\nNama: {nama}\nPesanan:\n{pesanan}\nTotal: {total}\nPenerimaan: {pickup}\nAlamat/Outlet: {lokasi}\n\nAku sudah melakukan pembayaran melalui QRIS.\n\nBerikut bukti pembayarannya. Terima kasih!',
  E'Pesanan dianggap sah setelah pembayaran diterima dan dikonfirmasi admin melalui WhatsApp.\nPesanan yang sudah mulai diproses tidak dapat dibatalkan.\nHarga dan ketersediaan menu mengikuti informasi dari brand asal dan dapat berubah.\nPickup dilakukan sesuai jadwal yang dipilih.\nPelanggan bertanggung jawab memastikan informasi pickup yang diberikan sudah benar.\nMINCHII adalah jasa pemesanan independen dan bukan bagian resmi dari brand mana pun yang tercantum.',
  'Jika minuman yang kamu terima tidak sesuai pesanan (salah menu/varian), hubungi admin via WhatsApp maksimal 1 jam setelah pickup dengan foto minuman & nomor order. Kami bantu cek dan carikan solusi ♡',
  '[
    {"q":"Bagaimana cara memesan?","a":"Pilih brand → pilih menu & varian → masukkan keranjang → checkout. Setelah itu bayar lewat QRIS dan kirim bukti pembayaran via WhatsApp."},
    {"q":"Apakah bisa memesan dari beberapa brand?","a":"Bisa! Satu keranjang boleh berisi beberapa brand. Kamu tetap dapat satu nomor order, dan tiap brand mendapat nomor antrean sendiri (misalnya A012 untuk Tomoro dan C004 untuk Mixue)."},
    {"q":"Bagaimana cara pembayaran?","a":"Pembayaran memakai QRIS. Scan QRIS yang muncul setelah checkout, bayar sesuai total, lalu kirim bukti pembayaran lewat tombol WhatsApp. Admin memverifikasi secara manual."},
    {"q":"Apakah bisa pickup terjadwal?","a":"Bisa. Saat checkout pilih “Jadwalkan pickup” lalu tentukan jam pengambilan (minimal 15 menit dari sekarang, maksimal 3 hari ke depan)."},
    {"q":"Bagaimana cara melihat nomor antrean?","a":"Nomor antrean dibuat setelah pembayaran dikonfirmasi admin. Kamu bisa melihatnya di halaman Lacak Pesanan. Papan antrean tiap brand juga tampil di beranda."},
    {"q":"Bagaimana cara melacak pesanan?","a":"Buka menu Lacak, masukkan nomor order dan 4 digit terakhir nomor WhatsApp yang kamu pakai saat checkout. Status diperbarui secara real-time."},
    {"q":"Apakah pesanan bisa dibatalkan?","a":"Pesanan yang belum diproses bisa dibatalkan dengan menghubungi admin via WhatsApp. Pesanan yang sudah mulai diproses tidak dapat dibatalkan."}
  ]'::jsonb, 'MINCHII', 'Jasa order minuman favorit dari banyak brand ♡')
on conflict (id) do nothing;

insert into public.brands (slug, name, short_name, tagline, description, color, queue_prefix, sort_order, price_cap_enabled) values
 ('kopi-kenangan','Kopi Kenangan','Kenangan','Kopi susu andalan','Pesan menu Kopi Kenangan dari outlet pilihanmu.','#C9A0DC','F',1,false),
 ('fore-coffee','Fore Coffee','Fore','Kopi segar setiap hari','Pesan menu Fore dari outlet pilihanmu.','#7FB3A6','D',2,false),
 ('chagee','Chagee','Chagee','Milk tea ala tea house','Pesan menu Chagee dari outlet pilihanmu.','#9DB8A0','B',3,false),
 ('tomoro-coffee','Tomoro Coffee','Tomoro','Kopi harian favorit','Harga mengikuti daftar promo resmi Tomoro.','#E8A87C','A',4,true),
 ('mixue','Mixue','Mixue','Es krim & teh segar','Pesan menu Mixue dari outlet pilihanmu.','#F28B9B','C',5,false)
on conflict (slug) do nothing;

-- Kategori & struktur customisasi bawaan (bisa diubah/dihapus admin)
do $$
declare b record; g uuid;
begin
  for b in select * from public.brands loop
    insert into public.product_categories(brand_id, name, sort_order) values (b.id,'Coffee',1),(b.id,'Non-Coffee',2),(b.id,'Tea',3) on conflict do nothing;
    if exists (select 1 from public.variant_groups where brand_id = b.id) then continue; end if;
    if b.slug = 'tomoro-coffee' then
      insert into public.variant_groups(brand_id,name,selection,is_required,sort_order) values (b.id,'Ukuran','single',true,1) returning id into g;
      insert into public.product_variants(group_id,label,is_default,sort_order) values (g,'Small',true,1);
      insert into public.variant_groups(brand_id,name,selection,is_required,sort_order) values (b.id,'Gula','single',true,2) returning id into g;
      insert into public.product_variants(group_id,label,is_default,sort_order) values (g,'Normal',true,1),(g,'Less',false,2);
    else
      insert into public.variant_groups(brand_id,name,selection,is_required,sort_order) values (b.id,'Ukuran','single',true,1) returning id into g;
      insert into public.product_variants(group_id,label,is_default,sort_order) values (g,'Regular',true,1),(g,'Large',false,2);
      insert into public.variant_groups(brand_id,name,selection,is_required,sort_order) values (b.id,'Level gula','single',true,2) returning id into g;
      insert into public.product_variants(group_id,label,is_default,sort_order) values (g,'Normal',true,1),(g,'Less Sugar',false,2),(g,'No Sugar',false,3);
      insert into public.variant_groups(brand_id,name,selection,is_required,sort_order) values (b.id,'Level es','single',true,3) returning id into g;
      insert into public.product_variants(group_id,label,is_default,sort_order) values (g,'Normal Ice',true,1),(g,'Less Ice',false,2),(g,'No Ice',false,3);
      insert into public.variant_groups(brand_id,name,selection,is_required,sort_order) values (b.id,'Pilihan susu','single',false,4);
      insert into public.variant_groups(brand_id,name,selection,is_required,max_select,sort_order) values (b.id,'Topping','multi',false,3,5);
      insert into public.variant_groups(brand_id,name,selection,is_required,max_select,sort_order) values (b.id,'Extra shot','multi',false,2,6);
    end if;
  end loop;
end $$;
-- Catatan: grup "Pilihan susu", "Topping", "Extra shot" sengaja kosong (tidak tampil
-- di website) sampai admin mengisi pilihan & harga tambahannya sesuai menu resmi.
