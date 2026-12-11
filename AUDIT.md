# Audit & rencana revisi — MINCHII (Tahap 1)

Dokumen ini mencatat kondisi proyek sebelum revisi, apa yang dipertahankan, apa yang diubah, dan cara aman memigrasi database.

## 1. Kondisi sebelum revisi

| Bagian | Isi | Keputusan |
|---|---|---|
| Teknologi | Next.js 15 + Tailwind + Supabase (Postgres, Auth, Storage, Realtime) + Vercel | **Dipertahankan.** Sudah sesuai rekomendasi. |
| Alur order lama ("Custom Order") | Pilih brand → menu → keranjang → checkout pickup → QRIS manual → bukti via WhatsApp | **Dipertahankan sebagai data lama.** Fungsi SQL lama tetap ada; UI baru memakai alur v2. |
| Antrean lama (`queues`) | Per brand per hari (A001, C001) | **Tetap ada (legacy).** Antrean baru `order_queues` per **outlet** & **tanggal operasional** (#001). |
| `pickup_locations` | Titik pickup umum | **Tetap ada, tidak dipakai UI baru.** Lokasi "(contoh)" dinonaktifkan (tidak dihapus). |
| Katalog, varian, harga, riwayat harga, batas harga Tomoro | Sudah dinamis dari dashboard | **Dipertahankan**, diperluas dengan harga & ketersediaan per outlet. |
| Promo, pengaturan toko, login admin, role staff/admin/owner | Sudah jalan | **Dipertahankan**, ditambah izin "data sensitif". |
| Brand Janji Jiwa | Ada di data lama | **Dinonaktifkan, tidak dihapus** (riwayat aman). Brand tahap pertama: Kopi Kenangan, Fore, Chagee, Tomoro, Mixue. |
| Data contoh (produk/harga/lokasi) | Ada di seed lama, berlabel "contoh" | **Tidak lagi ada di seed production.** Dipindah ke `supabase/demo/seed_demo.sql` (khusus testing, semua bernama "DEMO"). |
| Nama | "minchii! coffe" | **Diganti "MINCHII"** di seluruh website & pengaturan. |

## 2. Pemetaan tabel yang diminta → database

| Diminta | Implementasi |
|---|---|
| users / customers | Tabel `users` (pelanggan, kunci = nomor WA) + view `customers` |
| admin_users | Tabel `admins` + view `admin_users` (role, aktif, `can_view_secrets`) |
| brands, products, product_categories | Tetap |
| product_variants, product_customizations | `variant_groups` (grup customisasi per brand) + `product_variants` (pilihan, bisa khusus 1 produk) + `products.excluded_group_ids`; view `product_customizations` = customisasi efektif per produk |
| outlets, outlet_products | Baru. Harga/ketersediaan per outlet di `outlet_products` |
| orders, order_items | `orders` = pesanan induk (1 checkout, 1 pembayaran). `order_outlets` = **sub-pesanan per outlet**. `order_items` ditautkan ke sub-pesanan |
| order_queues | Baru: 1 antrean per sub-pesanan, unik per (outlet, tanggal, nomor). Riwayat di `order_queue_events` |
| payments | Diperluas: kanal (WhatsApp/online), ID transaksi gateway, link bayar, kedaluwarsa, tipe bayar. Riwayat di `payment_events` |
| delivery_addresses | Baru (alamat tujuan, terpisah dari lokasi customer & outlet) |
| shipping_fees | Baru: jangkauan & ongkir per outlet per kota/kecamatan |
| promotions | Tetap |
| notifications | Baru: admin & customer, status kirim WhatsApp |
| brand_information, brand_passes, wifi_passwords | Baru, **hanya** owner/admin dengan izin data sensitif (RLS) |
| admin_activity_logs | Baru: log otomatis semua perubahan admin (data sensitif ditandai) |
| (tambahan) fee_rules | Biaya jasa/tambahan/minimum transaksi per brand, outlet, atau metode penerimaan |

## 3. Backup sebelum migrasi

Jalankan **sebelum** file 0005–0009 di database yang sudah berisi data:

1. Supabase Dashboard → Project Settings → Database → **Backups**: pastikan backup harian terbaru ada (paket Pro), atau
2. Dari komputer: `pg_dump "postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres" -n public -f backup_sebelum_0005.sql`
3. Simpan file backup di tempat aman (bukan di repo).

Migrasi 0005–0009 **aditif**: tidak ada `drop table`/`drop column`. Sudah diuji pada database berisi data lama: jumlah pesanan, antrean, dan produk sebelum = sesudah, dan 86 tes fungsi lama tetap lulus sebelum upgrade.

## 4. Urutan migrasi

Instalasi baru: `0001` → `0002` → `0003` → `0004` → `0005` → `0006` → `0007` → `0008` → `0009` → `seed.sql`.
Upgrade dari versi sebelumnya: backup → `0005` → `0006` → `0007` → `0008` → `0009`.
(`0005` harus dijalankan **terpisah** lebih dulu karena menambah nilai enum.)

## 5. Hal yang butuh keputusan/data dari pemilik

- **Data outlet resmi**: brand tidak menyediakan API outlet publik yang bisa diandalkan, jadi outlet diisi admin (Outlet Management). Tidak ada outlet yang dikarang.
- **Menu & harga**: diisi admin dari sumber resmi masing-masing brand (harga Tomoro dari PDF promo resmi, dengan batas harga referensi).
- **Payment gateway**: diimplementasikan **Midtrans Snap** (QRIS, VA, e-wallet, kartu — sesuai yang aktif di akun Midtrans). Perlu akun Midtrans + Server Key. Xendit bisa ditambahkan dengan pola yang sama (`src/lib/payments`).
- **WhatsApp otomatis**: Click-to-Chat selalu tersedia. Notifikasi WhatsApp otomatis memakai provider pihak ketiga (contoh: Fonnte) dan aktif hanya jika token diisi.
