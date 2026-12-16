-- =====================================================================
-- 0013 — Alasan tutup toko + link Saluran WhatsApp
-- close_reason          teks alasan yang tampil di popup "Kami sedang tutup" (diisi admin)
-- whatsapp_channel_url  link Saluran WhatsApp (info buka/tutup); hanya URL whatsapp.com/channel/…
-- Aman dijalankan ulang. store_settings sudah publik-baca (tanpa data rahasia).
-- =====================================================================
alter table public.store_settings add column if not exists close_reason text;
alter table public.store_settings add column if not exists whatsapp_channel_url text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'store_channel_url_ck') then
    alter table public.store_settings add constraint store_channel_url_ck
      check (whatsapp_channel_url is null or whatsapp_channel_url ~ '^https://(www\.)?whatsapp\.com/channel/[A-Za-z0-9_-]+/?$');
  end if;
end $$;
alter table public.store_settings alter column whatsapp_channel_url set default 'https://whatsapp.com/channel/0029Vb8cBC1DzgT2X2tRp92B';
update public.store_settings set whatsapp_channel_url = 'https://whatsapp.com/channel/0029Vb8cBC1DzgT2X2tRp92B' where id = 1 and whatsapp_channel_url is null;
