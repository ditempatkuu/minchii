import 'server-only';
import { supabaseServer } from './supabase/server';
import type { Brand, PopularProduct, Promotion, StoreSettings, StoreStatus } from './types';

/** Data publik untuk halaman pelanggan. Dibaca langsung dari database (tanpa cache). */
export async function getStore() {
  const sb = await supabaseServer();
  const [settings, status] = await Promise.all([sb.from('store_settings').select('*').eq('id', 1).maybeSingle(), sb.rpc('store_status')]);
  return { settings: (settings.data as StoreSettings | null) ?? null, status: (status.data as StoreStatus | null) ?? null };
}
export async function getBrands(): Promise<Brand[]> {
  const sb = await supabaseServer();
  const { data } = await sb.from('brands').select('*').eq('is_active', true).order('sort_order');
  return (data as Brand[]) ?? [];
}
export async function getPopular(limit = 8): Promise<PopularProduct[]> {
  const sb = await supabaseServer();
  const { data } = await sb.rpc('popular_products', { p_limit: limit });
  return (data as PopularProduct[]) ?? [];
}
export async function getPromos(): Promise<Promotion[]> {
  const sb = await supabaseServer();
  const { data } = await sb.from('promotions').select('*').order('created_at', { ascending: false });
  return (data as Promotion[]) ?? [];
}
export async function getCategories(): Promise<{ name: string; products: number }[]> {
  const sb = await supabaseServer();
  const { data } = await sb.rpc('home_categories');
  return (data as { name: string; products: number }[]) ?? [];
}
