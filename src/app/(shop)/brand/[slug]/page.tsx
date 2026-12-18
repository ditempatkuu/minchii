import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { supabaseServer } from '@/lib/supabase/server';
import type { BrandOutlets } from '@/lib/types';
import { BrandMark } from '@/components/BrandMark';
import { OutletLocator } from '@/components/OutletLocator';
import { PopTitle } from '@/components/Notebook';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ produk?: string }> };

// cache(): judul tab & isi halaman memakai satu kali ambil data yang sama.
// Hanya kolom yang dipakai kartu outlet yang dikirim ke HP (jam buka mingguan, info, dll. tidak ikut) supaya halaman ringan.
const load = cache(async (slug: string) => {
  const sb = await supabaseServer();
  const { data } = await sb.rpc('get_brand_outlets', { p_slug: slug });
  const d = data as BrandOutlets | null;
  if (!d) return null;
  const outlets = d.outlets.map((o) => ({
    id: o.id, name: o.name, province: o.province, city: o.city, district: o.district, address: o.address,
    latitude: o.latitude, longitude: o.longitude, open_now: o.open_now,
    accepts_pickup: o.accepts_pickup, accepts_delivery: o.accepts_delivery, queue_paused: o.queue_paused,
    delivery_areas: o.delivery_areas.map((a) => ({ city: a.city })),
    active_count: o.active_count, estimate_minutes: o.estimate_minutes,
  })) as unknown as BrandOutlets['outlets'];
  return { ...d, outlets };
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  return { title: d ? `Pilih outlet ${d.brand.name}` : 'Brand' };
}

export default async function BrandPage({ params, searchParams }: Props) {
  const [{ slug }, { produk }] = await Promise.all([params, searchParams]);
  const data = await load(slug);
  if (!data) notFound();
  const b = data.brand;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/brand" className="chip-ink mb-5 inline-flex items-center gap-1 px-3 py-1.5 text-sm"><ChevronLeft size={16} /> Semua brand</Link>
      <div className="notebook mb-6">
        <div className="notebook-paper flex flex-wrap items-center gap-4 p-5" style={{ background: `linear-gradient(120deg, #FFFDF9 55%, ${b.color}55)` }}>
          <BrandMark brand={b} size={72} />
          <div className="min-w-0 flex-1">
            <PopTitle as="h1" className="text-4xl">{b.name}</PopTitle>
            <p className="hand mt-1 text-xl text-plum-soft">{b.description ?? b.tagline}</p>
          </div>
          {!b.is_available && <span className="rounded-full border-2 border-plum bg-red-100 px-3 py-1 text-sm font-black text-red-700">Sementara tidak menerima pesanan</span>}
        </div>
      </div>
      <OutletLocator outlets={data.outlets} brandName={b.name} productId={produk ?? null} />
    </div>
  );
}
