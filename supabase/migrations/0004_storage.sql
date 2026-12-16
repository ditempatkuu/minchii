-- =====================================================================
-- minchii! coffe — 0004 Supabase Storage (khusus Supabase)
--   public-assets  : foto produk, logo, banner, QRIS, maskot (publik baca)
--   payment-proofs : bukti pembayaran (privat, hanya admin)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-assets', 'public-assets', true, 5242880, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "minchii public assets read" on storage.objects;
drop policy if exists "minchii admin assets write" on storage.objects;
drop policy if exists "minchii admin assets update" on storage.objects;
drop policy if exists "minchii admin assets delete" on storage.objects;
drop policy if exists "minchii proofs admin read" on storage.objects;
drop policy if exists "minchii proofs admin write" on storage.objects;

create policy "minchii public assets read" on storage.objects for select
  using (bucket_id = 'public-assets');

create policy "minchii admin assets write" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-assets' and public.is_admin('admin'));
create policy "minchii admin assets update" on storage.objects for update to authenticated
  using (bucket_id = 'public-assets' and public.is_admin('admin'));
create policy "minchii admin assets delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-assets' and public.is_admin('admin'));

create policy "minchii proofs admin read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin('staff'));
create policy "minchii proofs admin write" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and public.is_admin('staff'));
