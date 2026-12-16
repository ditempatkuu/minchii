-- =====================================================================
-- MINCHII — 0009 rebranding & penyesuaian data (tidak menghapus data)
-- =====================================================================

-- Nama resmi: MINCHII (bukan "minchii! coffe")
update public.store_settings set
  store_name = 'MINCHII',
  tagline = case when tagline in ('Semua minuman favoritmu, satu tempat ♡', '') then 'Jasa order minuman favorit dari banyak brand ♡' else tagline end,
  checkout_message_template = replace(checkout_message_template, 'minchii! coffe', 'MINCHII'),
  terms = replace(terms, 'minchii! coffe', 'MINCHII')
where id = 1;
alter table public.store_settings alter column store_name set default 'MINCHII';
alter table public.store_settings alter column tagline set default 'Jasa order minuman favorit dari banyak brand ♡';

-- Brand tahap pertama: Kopi Kenangan, Fore, Chagee, Tomoro, Mixue.
-- Janji Jiwa TIDAK dihapus (data & riwayat aman), hanya dinonaktifkan.
update public.brands set is_active = false where slug = 'janji-jiwa';
update public.brands set sort_order = case slug
  when 'kopi-kenangan' then 1 when 'fore-coffee' then 2 when 'chagee' then 3 when 'tomoro-coffee' then 4 when 'mixue' then 5 else sort_order end;

-- Lokasi pickup lama berlabel "(contoh)" bukan outlet nyata → dinonaktifkan (tidak dihapus).
update public.pickup_locations set is_active = false where name like '%(contoh)%';
