import 'server-only';
import { cache } from 'react';
import { supabaseServer } from './supabase/server';
import type { Brand, PopularProduct, Promotion, StoreSettings, StoreStatus } from './types';

/** Data publik untuk halaman pelanggan. cache() = dibaca sekali per permintaan halaman walau dipanggil di layout & halaman. */
export const getStore = cache(async () => {
  const sb = await supabaseServer();
  const [settings, status] = await Promise.all([sb.from('store_settings').select('*').eq('id', 1).maybeSingle(), sb.rpc('store_status')]);
  return { settings: (settings.data as StoreSettings | null) ?? null, status: (status.data as StoreStatus | null) ?? null };
});
export const getBrands = cache(async (): Promise<Brand[]> => {
  const sb = await supabaseServer();
  const { data } = await sb.from('brands').select('*').eq('is_active', true).order('sort_order');
  return (data as Brand[]) ?? [];
});
export const getPopular = cache(async (limit = 8): Promise<PopularProduct[]> => {
  const sb = await supabaseServer();
  const { data } = await sb.rpc('popular_products', { p_limit: limit });
  return (data as PopularProduct[]) ?? [];
});
export const getPromos = cache(async (): Promise<Promotion[]> => {
  const sb = await supabaseServer();
  const { data } = await sb.from('promotions').select('*').order('created_at', { ascending: false });
  return (data as Promotion[]) ?? [];
});
export const getCategories = cache(async (): Promise<{ name: string; products: number }[]> => {
  const sb = await supabaseServer();
  const { data } = await sb.rpc('home_categories');
  return (data as { name: string; products: number }[]) ?? [];
});
