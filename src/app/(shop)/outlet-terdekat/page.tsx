import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { supabasePublic } from '@/lib/supabase/public';
import { getBrands } from '@/lib/data';
import type { BrandOutlets } from '@/lib/types';
import { NearestOutlets, type NearOutlet } from '@/components/NearestOutlets';
import { PopTitle } from '@/components/Notebook';

export const metadata: Metadata = { title: 'Outlet terdekat' };
export const revalidate = 30;

export default async function NearestPage() {
  const brands = (await getBrands()).filter((b) => b.is_available);
  const sb = supabasePublic();
  const per = await Promise.all(brands.map(async (b) => ({ b, d: (await sb.rpc('get_brand_outlets', { p_slug: b.slug })).data as BrandOutlets | null })));
  const outlets: NearOutlet[] = per.flatMap(({ b, d }) => (d?.outlets ?? []).map((o) => ({
    id: o.id, name: o.name, address: o.address, city: o.city, province: o.province,
    latitude: o.latitude != null ? Number(o.latitude) : null, longitude: o.longitude != null ? Number(o.longitude) : null,
    brand: b.name, brandSlug: b.slug, color: b.color,
    open_now: o.open_now, accepts_pickup: o.accepts_pickup, accepts_delivery: o.accepts_delivery, queue_paused: o.queue_paused,
    active_count: o.active_count, estimate_minutes: o.estimate_minutes,
  })));
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/brand" className="chip-ink mb-5 inline-flex items-center gap-1 px-3 py-1.5 text-sm"><ChevronLeft size={16} /> Semua brand</Link>
      <PopTitle as="h1" className="text-4xl">Outlet terdekat</PopTitle>
      <p className="hand mb-5 mt-1 text-xl text-plum-soft">Cari outlet dari semua brand, urut dari yang paling dekat denganmu.</p>
      <NearestOutlets outlets={outlets} brands={brands.map((b) => ({ slug: b.slug, name: b.name, color: b.color }))} />
    </div>
  );
}
