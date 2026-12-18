import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { supabasePublic } from '@/lib/supabase/public';
import type { BrandOutlets } from '@/lib/types';
import { BrandMark } from '@/components/BrandMark';
import { OutletLocator, type OutletRowLite } from '@/components/OutletLocator';
import { PopTitle } from '@/components/Notebook';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 30;
// Kosong = halaman dibuat saat pertama dibuka, lalu disimpan siap-saji (diperbarui tiap 30 detik).
export function generateStaticParams() { return []; }

// cache(): judul tab & isi halaman memakai satu kali ambil data yang sama.
// Hanya kolom yang dipakai kartu outlet yang dikirim ke HP (jam buka mingguan, info, dll. tidak ikut) supaya halaman ringan.
const load = cache(async (slug: string) => {
  const { data } = await supabasePublic().rpc('get_brand_outlets', { p_slug: slug });
  const d = data as BrandOutlets | null;
  if (!d) return null;
  // Dikirim sebagai baris ringkas (tanpa nama kolom berulang) supaya ukurannya kecil; dibentuk ulang di OutletLocator.
  const rows: OutletRowLite[] = d.outlets.map((o) => [
    o.id, o.name, o.province, o.city, o.district, o.address,
    o.latitude == null ? null : Number(o.latitude), o.longitude == null ? null : Number(o.longitude), o.open_now,
    o.accepts_pickup ? 1 : 0, o.accepts_delivery ? 1 : 0, o.queue_paused ? 1 : 0,
    Array.from(new Set(o.delivery_areas.map((a) => a.city))), o.active_count, o.estimate_minutes,
  ]);
  return { brand: d.brand, rows };
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  return { title: d ? `Pilih outlet ${d.brand.name}` : 'Brand' };
}

export default async function BrandPage({ params }: Props) {
  const { slug } = await params;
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
      <OutletLocator rows={data.rows} brandName={b.name} />
    </div>
  );
}
