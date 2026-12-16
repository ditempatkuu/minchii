-- =====================================================================
-- MINCHII — 0005 enum tambahan (platform multi-brand & multi-outlet)
-- SEBELUM MENJALANKAN 0005–0009 DI DATABASE YANG SUDAH BERISI DATA:
--   lakukan backup (lihat AUDIT.md → "Backup sebelum migrasi").
-- File ini dipisah karena nilai enum baru harus di-commit sebelum dipakai.
-- Semua perubahan bersifat ADITIF: tidak ada tabel/kolom lama yang dihapus.
-- =====================================================================

alter type public.order_status add value if not exists 'menunggu_konfirmasi' before 'menunggu_pembayaran';
alter type public.order_status add value if not exists 'sedang_dikirim' after 'siap_diambil';

alter type public.payment_status add value if not exists 'pending';
alter type public.payment_status add value if not exists 'failed';
alter type public.payment_status add value if not exists 'expired';
alter type public.payment_status add value if not exists 'cancelled';

do $$ begin
  create type public.queue_state as enum ('waiting','confirmed','processing','ready','completed','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.fulfillment_type as enum ('pickup','delivery');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.pay_channel as enum ('whatsapp','online');
exception when duplicate_object then null; end $$;
