# MINCHII 🧋

Platform jasa order minuman multi-brand milik **Dhea** (IG [@wwdiaaarc](https://instagram.com/wwdiaaarc), WA 0858-0844-1572) untuk domain **minchii.my.id**.

**Teknologi:** Next.js 15 (App Router) · Tailwind CSS · Supabase (PostgreSQL, Auth, Storage, Realtime) · Midtrans · Vercel

> Ini revisi dari proyek *minchii! coffe*. Proyek **tidak dibangun ulang dari nol**. Fitur lama tetap ada, dan perubahannya dicatat di **`AUDIT.md`**. Baca file itu sebelum menjalankan migrasi.

---

## Yang baru di versi platform (v2)

**Tampilan:** taplak gingham pink, kartu "buku catatan" biru bergaris cokelat dengan ring binder, judul bubble bergaris (Sniglet), tulisan tangan (Patrick Hand), dan maskot original kelinci **Mimi**. Hiasan melayang (hati, bintang, awan, kelinci, gelas) tampil di halaman pelanggan **dan** dashboard admin, dan berhenti bergerak jika perangkat meminta *reduce motion*.

**Pelanggan**
- Beranda: logo, pencarian, brand, kategori, produk populer, promo, info layanan, tombol mulai pesan, dan keranjang.
- Brand (Kopi Kenangan, Fore, Chagee, Tomoro, Mixue; dinamis dari admin) → **pilih outlet** dengan filter provinsi/kota/kecamatan/nama dan tombol "Terdekat" (lokasi HP).
- Tiga lokasi dipisah: **lokasi pelanggan**, **lokasi outlet**, dan **alamat tujuan**. Contoh: pelanggan di Bogor bisa pesan dari outlet Depok, dikirim ke Bogor.
- Menu, harga, dan ketersediaan **per outlet**. Customisasi per produk: ukuran, gula, es, susu, topping, extra shot.
- Keranjang otomatis dipecah menjadi **sub-pesanan per outlet**, masing-masing dengan nomor antrean sendiri.
- Checkout **Delivery** (cek jangkauan & ongkir per outlet) atau **Pickup** (sekarang atau terjadwal).
- Pembayaran: **Order via WhatsApp** (pesan otomatis, admin konfirmasi) atau **bayar online Midtrans** (QRIS/VA/e-wallet). Status lunas **hanya** diubah oleh webhook yang terverifikasi, tidak oleh halaman redirect.
- Status pesanan dan status pembayaran ditampilkan terpisah, ditambah notifikasi pesanan.

**Admin** (`/admin`): Dashboard (filter tanggal & brand), Pesanan, **Queue Management** (per outlet & tanggal operasional: Waiting → Confirmed → Processing → Ready → Completed / Cancelled), Customer, Outlet (area & ongkir, menu & harga per outlet), Brand, Katalog, Varian, Harga, Biaya (per brand/outlet/metode), Promo, Pembayaran, Notifikasi (realtime + lonceng), Laporan keuangan (CSV), Pengaturan, dan Admin.
**Data sensitif** (**Brand Information**, **Pass Management**, **Daily Wi-Fi Password**) hanya bisa dibuka owner atau admin yang diberi centang *"boleh lihat data sensitif"*. Setiap perubahan dicatat di riwayat, dan datanya tidak pernah tampil di halaman pelanggan.

## Aturan penting yang dijaga database
- Harga, biaya jasa, ongkir, dan diskon dihitung ulang server (`quote_v2`, `create_order_v2`). Angka dari browser diabaikan.
- Nomor order unik. **Nomor antrean terpisah per outlet & per tanggal** (`#001`, `#002`…), dibuat dengan counter atomik + unique constraint.
- Webhook Midtrans: signature SHA-512 dicek, status ditanyakan ulang ke Midtrans, nominal harus cocok, dan proses idempoten. Status *expired/failed* ikut dicatat.
- Pembayaran online hanya bisa ditandai lunas manual oleh owner/admin dengan catatan.
- Antrean tidak bisa naik ke Confirmed sebelum pembayaran lunas.
- Tomoro: harga jual per outlet tidak boleh melebihi harga referensi.
- Fungsi internal & gateway dicabut aksesnya dari publik. Fungsi `gateway_*` hanya bisa dipanggil server (service role).

---

## Upgrade dari versi lama (database sudah berisi data)
1. **Backup dulu:** Supabase → Database → Backups, atau `pg_dump "$DATABASE_URL" -Fc -f minchii-backup.dump`.
2. SQL Editor: jalankan **`0005_platform_enums.sql` sendirian** (enum baru harus di-commit dulu).
3. Lalu jalankan berurutan: `0006` → `0007` → `0008` → `0009` → `0010` → `0011`.
4. Data lama (brand, produk, pesanan, admin) tetap ada. Janji Jiwa **dinonaktifkan, tidak dihapus**. Lokasi pickup "(contoh)" dinonaktifkan.

## Instalasi baru
Jalankan `0001` sampai `0004`, lalu `0005` **sendirian**, lalu `0006`–`0011`, lalu `supabase/seed.sql`, lalu (opsional) `supabase/data/kopi_kenangan_outlets.sql` `supabase/data/kopi_kenangan_menu.sql`, dan `supabase/data/kopi_kenangan_options.sql`.
- `seed.sql` hanya berisi pengaturan, 5 brand, kategori, dan grup customisasi. **Tidak ada outlet, menu, atau harga palsu**. Semuanya diisi admin dari data resmi.
- `supabase/demo/seed_demo.sql` berisi outlet & menu berlabel **DEMO** untuk uji coba. **Jangan dijalankan di database produksi.**

## Data outlet resmi Kopi Kenangan
- `supabase/migrations/0010_outlet_source.sql` menambah kolom sumber data outlet. Jalankan setelah 0009.
- `supabase/data/kopi_kenangan_outlets.sql` berisi **1.392 outlet resmi** Kopi Kenangan di 171 kota dan 28 provinsi. Sumbernya https://kenanganglobal.com/id/outlets (diambil 8 Desember 2026). Isinya nama, alamat, jam buka, koordinat & link peta. Provinsi dipetakan dari nama kota. Kecamatan diambil dari alamat, dan terisi untuk sekitar 72% outlet.
- Jalankan file itu di SQL Editor **setelah** `seed.sql`. File ini aman dijalankan ulang kapan pun untuk memperbarui data: outlet dicocokkan lewat ID resmi, jadi tidak ada duplikat, dan pengaturan admin (delivery, ongkir, antrean, menu & harga) tidak ditimpa. Outlet yang sudah tutup tidak dihapus otomatis, jadi nonaktifkan manual.
- Semua outlet masuk sebagai **pickup**. Delivery dan ongkir diaktifkan admin per outlet. Menu & harga per outlet tetap diisi admin.
- Data mentahnya juga disertakan: `supabase/data/kopi_kenangan_outlets_source.tsv`.

## Menu Kopi Kenangan (harga asli & promo)
- `supabase/migrations/0011_promo_price_display.sql`: website menampilkan **harga asli dicoret** di samping harga promo. Harga asli = kolom *Harga asli / referensi* di Katalog. Jalankan setelah 0010.
- `supabase/data/kopi_kenangan_menu.sql`: 88 menu Kopi Kenangan dari PDF harga revisi (7 kategori: Coffee, Non-Coffee, Tea, Kenangan Frappe, Kenangan Toast, Bakery, Cookies & Cake). Jalankan setelah `seed.sql` dan 0011. Aman dijalankan ulang (dicocokkan lewat nama).
- `supabase/data/kopi_kenangan_options.sql`: pilihan menu (Suhu, Ukuran +Rp5.000, Biji kopi, Susu Oatside +Rp2.500, Level gula, Level es, Syrup, Topping & espresso shot +Rp6.000). Jalankan setelah file menu. Aman dijalankan ulang; harga tambahan bisa diubah di admin → Varian.
- Foto menu ada di `public/menu/kopi-kenangan/` dan ikut ter-deploy bersama website.
- Menu berlaku di semua outlet Kopi Kenangan. Harga khusus per outlet tetap bisa diatur di Outlet → menu & harga.

## Deploy

### 1. Supabase
1. Buat project di [supabase.com](https://supabase.com) (region **Singapore**).
2. Buka **SQL Editor** dan jalankan isi file berikut **berurutan**:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_functions.sql`
   3. `supabase/migrations/0003_rls.sql`
   4. `supabase/migrations/0004_storage.sql`
   5. Lanjutkan sesuai *Instalasi baru* di atas (0005 sendirian, lalu 0006–0009, lalu `seed.sql`).
3. **Authentication → Sign In / Providers → Email:** matikan **"Allow new users to sign up"**, supaya hanya akun buatan kamu yang bisa login.
4. **Project Settings → API:** catat `Project URL`, `anon public key`, dan `service_role key` (rahasia!).

### 2. Akun admin pertama (owner)
```bash
npm install
cp .env.example .env.local   # isi URL, anon key, dan SUPABASE_SERVICE_ROLE_KEY
npm run create-admin         # isi email & password Dhea (password diketik, tidak disimpan)
```
Setelah itu, admin tambahan dibuat di Supabase → Authentication → Add user, lalu didaftarkan di menu **Admin** pada dashboard.

### 3. Vercel
1. Upload folder ini ke GitHub (file `.env.local` **jangan** ikut, sudah ada di `.gitignore`).
2. Di [vercel.com](https://vercel.com): **Add New Project** → pilih repo.
3. Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` = `https://minchii.my.id`
   - `SUPABASE_SERVICE_ROLE_KEY` (**rahasia**, hanya server; dibutuhkan webhook pembayaran & notifikasi WA)
   - `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION` (`false` untuk sandbox)
   - `WA_PROVIDER_TOKEN` (opsional, token Fonnte)
   - `CRON_SECRET` (string acak panjang)

   Jangan pernah memberi awalan `NEXT_PUBLIC_` pada kunci rahasia.
4. Deploy.

### 4. Domain minchii.my.id
Di Vercel buka **Settings → Domains** dan tambahkan `minchii.my.id` & `www.minchii.my.id`. Lalu di panel DNS registrar `.my.id`:
- `A` record `@` → `76.76.21.21`
- `CNAME` `www` → `cname.vercel-dns.com`

(Ikuti nilai yang ditampilkan Vercel jika berbeda.)

### 5. Sebelum buka toko (checklist)
- [ ] **Pengaturan → Pembayaran QRIS:** upload gambar QRIS & nama merchant.
- [ ] **Outlet:** tambahkan outlet asli tiap brand, area delivery & ongkir, lalu menu & harga per outlet.
- [ ] **Biaya:** atur biaya jasa per brand/outlet/metode.
- [ ] **Midtrans:** Dashboard → Settings → Payment → Notification URL = `https://minchii.my.id/api/payments/midtrans/webhook`. Coba dulu di sandbox.
- [ ] **Harga → Tomoro Coffee:** isi **harga referensi** & harga jual dari PDF promo Tomoro. PDF-nya belum saya terima, jadi angka sekarang masih contoh.
- [ ] **Katalog:** ganti produk contoh semua brand dengan menu asli, lalu hilangkan centang "Data contoh". Selama masih dicentang, website menampilkan label **"contoh"** agar tidak dianggap harga resmi.
- [ ] **Promo:** cek promo contoh `MINCHII10`, nonaktifkan atau ubah sesuai kebutuhan.
- [ ] Cek jam operasional, template pesan WA, S&K, dan garansi.
- [ ] Logo/banner brand: unggah hanya jika punya izin dari pemilik brand. Tanpa logo, website memakai monogram berwarna.

---

## Notifikasi & cron
- Notifikasi admin & pelanggan dibuat otomatis oleh trigger database dan tampil realtime di dashboard.
- Jika `WA_PROVIDER_TOKEN` diisi dan **Pengaturan → Notifikasi WA** aktif, pesan WhatsApp dikirim lewat Fonnte.
- `vercel.json` menjalankan `/api/cron` setiap hari. Cron ini mengirim notifikasi tertunda, menandai tagihan kedaluwarsa, dan menonaktifkan pass/Wi-Fi yang lewat masa berlaku. Plan gratis Vercel hanya mengizinkan cron harian. Untuk frekuensi lebih sering, panggil `/api/notifications/dispatch` dengan header `Authorization: Bearer <CRON_SECRET>` dari layanan cron luar.

## Catatan penting
- MINCHII adalah **jasa order independen**, tidak tersinkron dengan sistem resmi brand mana pun. Disclaimer ini tampil di website.
- Maskot **Mimi** adalah kelinci original buatan sendiri, bukan salinan karakter lain. Loopy tidak dipakai karena belum ada aset berlisensi.

## Alternatif slogan
1. Jasa order minuman favorit dari banyak brand ♡ *(dipakai sekarang)*
2. Satu keranjang, banyak brand ♡
3. Minuman favoritmu, kami yang antre
4. Pesan dari outlet mana saja, sampai di tanganmu
5. Little sips, big happy — MINCHII!

## Pengujian yang sudah dilakukan
- **93 tes SQL** (PostgreSQL 16) untuk platform v2: outlet & menu per outlet, quote/biaya/ongkir/promo, sub-pesanan, antrean per outlet tanpa bentrok, alur WA (konfirmasi → lunas → antrean), webhook (idempoten, nominal, expired/failed, attempt lama diabaikan), RLS & hak akses fungsi, pass/Wi-Fi (unik per outlet+tanggal, riwayat, staff ditolak), laporan, dan notifikasi.
- **Tes upgrade:** 86 tes lama tetap lolos, lalu backup `pg_dump` + migrasi 0005–0009 tanpa kehilangan data.
- **59 langkah tes browser end-to-end** (Playwright) di build produksi, termasuk: delivery dari outlet Depok ke Kota Bogor, redirect bayar **tidak** menandai lunas, signature palsu ditolak (401), webhook valid → lunas, dan data sensitif tidak muncul di halaman pelanggan.
- Belum diuji: Realtime (WebSocket), upload Storage, dan **akun sandbox Midtrans sungguhan**. Coba ketiganya sekali setelah deploy.

## Menu Chagee (dari poster)

- `supabase/data/chagee_menu.sql` — 36 menu Chagee dalam 10 kategori (New Menu, Favorit, BO·YA, Earl Grey, Teaspresso Latte, Snow Cap, Matcha, Fruit Tea, Frappe, Brewed Tea), sekaligus pilihan **Size & Milk / Size, Ice Level, Sweetness Level**. Jalankan setelah `seed.sql` dan migrasi 0011; aman diulang.
- Foto menu: `public/menu/chagee/*.webp` (dipotong dari poster).
- Harga poster "R | L" = Regular | Large (dalam ribuan). `price` = harga Regular, selisih Large jadi pilihan khusus-menu. Menu "Favorit" punya harga asli (`reference_price`, dicoret) dan harga promo.
- Pilihan Oat Milk tidak dimasukkan. Outlet Chagee ada di bagian "Outlet brand lain" di bawah.

## Outlet brand lain (Chagee, Fore, Tomoro, Mixue)

Daftar outlet Kopi Kenangan diambil dari situs resminya. Untuk brand lain tidak ada daftar resmi yang bisa diunduh otomatis (locator mereka dimuat lewat aplikasi/skrip), jadi tersedia **alur impor CSV**:

1. Isi `supabase/data/outlets/<brand>.csv` (bisa dibuka di Excel / Google Sheets, simpan sebagai CSV UTF-8). Kolom: `ref` (kode unik, jangan diubah setelah diimpor), `name`, `province`, `city`, `district`, `address`, `latitude`, `longitude`, `maps_url`, `hours` (mis. `10:00-22:00`), `info`, `is_active`.
2. Buat SQL: `node scripts/outlets-csv-to-sql.mjs chagee supabase/data/outlets/chagee.csv > supabase/data/outlets/chagee_outlets.sql` (brand: `chagee`, `fore-coffee`, `tomoro-coffee`, `mixue`).
3. Jalankan SQL-nya di Supabase SQL Editor (setelah `seed.sql` dan migrasi 0010). Aman diulang; pengaturan admin per outlet tidak ditimpa.

Status data:
- **Chagee**: `chagee.csv` berisi 50 outlet (46 aktif, 4 "segera buka" nonaktif) dari daftar publik per 2025–2026. Hanya ±10 outlet punya alamat jalan; sisanya nama mal + kota (tandanya ada di kolom `info`). Belum ada koordinat. Lengkapi dari Google Maps / tim Chagee.
- **Fore, Tomoro, Mixue**: CSV masih kosong (hanya header). Perkiraan jumlah: Fore ±388, Tomoro 600+, Mixue ±2.600 gerai. Isi dari data yang diberikan brand/mitra, lalu jalankan skrip di atas.

## Admin katalog: ganti foto, harga & promo

Admin → Katalog: klik ikon pensil pada produk untuk **mengganti foto** (unggah), **merevisi harga jual**, mengisi **harga asli** (tampil dicoret), dan mengaktifkan/nonaktifkan produk. Ada **Promo cepat** (isi diskon %, harga promo dihitung dari harga asli dan dibulatkan ke Rp500, lalu Simpan) serta **Promo massal** (diskon sekaligus untuk satu kategori atau semua produk, dan tombol Akhiri promo). Harga asli/promo hanya bisa diubah role owner. Kode promo (voucher) tetap diatur di Admin → Promo.

Katalog admin per brand: pilih tab brand (mis. Kopi Kenangan), lalu **cari menu**, saring per kategori, dan klik **Produk baru** untuk menambah item (nama, kategori, harga, harga asli, foto, varian yang dipakai).

## Menu Fore Coffee

`supabase/data/fore_menu.sql`: 79 menu dalam 12 kategori (Cheesy Blast, Favorite Choice, Fore Signature, Coffee, Americano Series, Non Coffee, Fore Junior, FOREveryone 1L, Fore Deli, Ice Blended, Refresher, Tea), urutan mengikuti halaman sumber. Harga pertama = promo (dibayar), harga kedua = harga asli (dicoret); semua selisih 20%. Foto belum ada (tampil ilustrasi warna, isi lewat Admin → Katalog → Edit). Urutan pilihan (ukuran/gula/es dsb.) belum dipetakan.

## Sinkron outlet tutup (jasdormoulii.shop)
Server MINCHII menarik `GET {situs}/api/public/outlets?slug=mouliishop&brand=chagee` lalu:
- outlet **tutup** di sumber → `queue_paused = true` (pesanan dijeda); buka lagi → otomatis dilanjutkan.
- outlet baru di sumber → dibuat otomatis (`source='jasdor'`); yang sudah ada dicocokkan lewat kode/nama.
- Kalau sumber gagal dibuka atau daftarnya terpotong, **tidak ada yang diubah**. `is_active` dari admin tidak disentuh.
- Jalan otomatis 1×/hari lewat `/api/cron`. Agar tiap 10 menit: pakai cron-job.org (gratis) memanggil
  `GET https://DOMAIN/api/cron/outlet-sync` dengan header `Authorization: Bearer <CRON_SECRET>`
  (atau Vercel Pro: tambahkan di `vercel.json`). Tes manual dengan perintah curl yang sama.
- Brand lain (Tomoro, Mixue): isi env `OUTLET_SYNC_SOURCES`.


## Outlet terdekat (semua brand)

Halaman `/outlet-terdekat` mengurutkan outlet semua brand dari lokasi pengguna (Geolocation API browser, diminta saat tombol ditekan). Lokasi hanya diproses di browser dan disimpan di sessionStorage, tidak dikirim ke server. Jarak adalah garis lurus. Tombol "Rute di Google Maps" membuka rute di Google Maps pengguna sendiri (tanpa API key). Outlet tanpa koordinat (mis. Chagee) ditaruh paling bawah dan rutenya memakai nama + alamat. Header `Permissions-Policy` di `next.config.mjs` kini mengizinkan `geolocation=(self)`.

## Menu & logo Tomoro, revisi menu di admin
Urutan jalan data (idempotent): `seed.sql` → migrasi `0011` → `supabase/data/tomoro_menu.sql` → `supabase/data/brand_logos.sql`.
- 31 menu Tomoro dari PDF menu (harga promo + harga asli dicoret). Opsi Suhu / Susu / Topping dengan tambahan harga Rp0 — isi harganya di admin → Customisasi.
- Logo Tomoro, Kopi Kenangan, Chagee, Fore, Mixue ada di `public/brands/`. Pastikan penggunaan logo sudah berizin.
- Admin → Produk: nama menu bisa diubah langsung di baris (Enter/blur), foto diganti dengan klik gambar (Storage `public-assets`, maks 5 MB). Catatan: jika nama diubah lalu file data `.sql` dijalankan ulang (mencocokkan nama), menu asli akan muncul lagi sebagai duplikat.

## Wi-Fi outlet (migrasi 0012) — mengubah aturan lama
Permintaan pemilik: password Wi-Fi Kopi Kenangan berlaku 30 hari dan terlihat oleh pemesan.
- Admin → Daily Wi-Fi: rentang "berlaku mulai–sampai" (bawaan 30 hari), rentang aktif satu outlet tidak boleh tumpang tindih.
- Centang "Tampilkan ke pelanggan" (bawaan aktif di form; `false` pada data lama). Password muncul di halaman pesanan hanya bila: dicentang, masih berlaku, pesanan **pickup** sudah diterima/dibayar, antrean outlet tidak dibatalkan, dan pelanggan membuka pesanan dengan kode + 4 digit WA.
- Tidak pernah muncul di halaman publik, daftar outlet, atau katalog. Brand Pass & Brand Information tetap internal admin.
- Risiko: siapa pun yang melakukan pemesanan yang sah dapat melihat passwordnya. Matikan centang bila tidak diinginkan.

## Tampilan
Mode gelap (tombol ikon di header; ikut pengaturan OS bila belum memilih), keranjang di pojok kanan atas, navigasi ikon-saja, sidebar admin bisa dibuka/tutup dengan tombol garis tiga, kartu produk berukuran seragam.

## Popup status toko & Saluran WhatsApp (migrasi 0013)
Popup "Kami sedang buka/tutup" muncul sekali per sesi (setelah popup selamat datang). Saat tutup menampilkan **alasan tutup** (admin → Pengaturan → "Alasan tutup"; bila kosong memakai alasan otomatis manual/libur/di luar jam), tombol **Gabung Saluran WhatsApp**, dan **Hubungi admin**. Link saluran bisa diubah di Pengaturan (hanya `https://whatsapp.com/channel/…`). Ikon Instagram ada di bar atas sebelum tombol mode gelap.

## Menu samping (laci)
Tombol garis tiga di kiri header membuka menu samping: daftar brand dengan logo (brand aktif ditandai), menu utama (Beranda, Outlet terdekat, Cari, Keranjang, Lacak Pesanan), Bantuan (Cara order & aturan harga, Syarat & Ketentuan, Hubungi admin) dan Sosial media (Saluran WhatsApp, Instagram). Ditutup lewat tombol X, klik latar, Esc, atau pindah halaman. Komponen: `src/components/SideMenu.tsx`; data brand & pengaturan dikirim dari `(shop)/layout.tsx`. Saluran WhatsApp juga ada di header (desktop), footer, dan popup toko tutup.

## Katalog & kategori (admin)
Admin dapat menambah/mengedit/menghapus produk dan menambah, merevisi nama, serta menghapus kategori per brand (Admin → Katalog). Menghapus kategori tidak menghapus produk. Footer: WhatsApp berupa ikon + teks "Chat WhatsApp" yang langsung membuka wa.me, tanpa menampilkan nomor.

## Nomor antrean aplikasi (0014) & produk populer
Nomor antrean MINCHII tetap otomatis. Setelah admin memesan lewat aplikasi outlet (mis. Kopken), admin mengetik nomor antrean aplikasi di Admin → Queue Management (kolom "No. aplikasi") atau di detail pesanan; nomor itu tampil di halaman pesanan customer. RPC `admin_set_app_queue_number` (staff ke atas) mencatat perubahan di riwayat antrean. Produk populer: klik bintang di Admin → Katalog (filter "Produk populer" tersedia); produk populer tampil di beranda.

## Semua pembayaran via WhatsApp & nomor antrean
Customer hanya melihat satu cara bayar: lewat WhatsApp. Admin mengonfirmasi, memberi instruksi bayar, memverifikasi pembayaran, lalu memesankan ke aplikasi outlet. Sebelum pembayaran dikonfirmasi, halaman pesanan customer TIDAK menampilkan nomor antrean/estimasi (disembunyikan di server oleh `get_order_public_v2`, bukan hanya di tampilan); nomor muncul setelah status Lunas. Pembayaran online (Midtrans) dimatikan oleh migrasi 0014 dan server menolaknya selama `online_payment_enabled = false`; kode gateway/webhook tetap ada tetapi tidak aktif dan tidak ada tombolnya di customer maupun pengaturan admin.

## Beranda langsung ke brand & menu
Beranda tidak lagi memakai hero besar: setelah status toko, tagline, dan kolom cari, pengunjung langsung melihat Pilih brand (dengan tombol Outlet terdekat), lalu Produk populer, kategori, promo, informasi layanan, Cara order, dan FAQ.
