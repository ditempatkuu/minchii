import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { supabaseServer } from '@/lib/supabase/server';
import type { ProductDetailV2 } from '@/lib/types';
import { ProductConfigurator } from '@/components/ProductConfigurator';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ outlet?: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string, outlet: string) {
  if (!UUID.test(id) || !UUID.test(outlet)) return null;
  const sb = await supabaseServer();
  const { data } = await sb.rpc('get_product_detail_v2', { p_product_id: id, p_outlet_id: outlet });
  return data as ProductDetailV2 | null;
}
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const d = await load((await params).id, (await searchParams).outlet ?? '');
  return { title: d ? `${d.product.name} — ${d.brand.name}` : 'Menu' };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ id }, { outlet }] = await Promise.all([params, searchParams]);
  if (!outlet) {
    // menu dibuka tanpa outlet → pilih outlet dulu (harga & stok per outlet)
    const sb = await supabaseServer();
    const { data } = await sb.from('products').select('brand_id').eq('id', UUID.test(id) ? id : '00000000-0000-0000-0000-000000000000').maybeSingle();
    if (!data) notFound();
    const { data: b } = await sb.from('brands').select('slug').eq('id', data.brand_id).maybeSingle();
    redirect(b ? `/brand/${b.slug}?produk=${id}` : '/brand');
  }
  const detail = await load(id, outlet);
  if (!detail) notFound();
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Link href={`/outlet/${detail.outlet.id}`} className="chip-ink mb-5 inline-flex items-center gap-1 px-3 py-1.5 text-sm"><ChevronLeft size={16} /> {detail.outlet.name}</Link>
      <ProductConfigurator detail={detail} />
    </div>
  );
}
