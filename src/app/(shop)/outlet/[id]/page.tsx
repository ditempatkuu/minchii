import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Bike, ChevronLeft, Clock, MapPin, Store, Users } from 'lucide-react';
import { cache } from 'react';
import { supabasePublic } from '@/lib/supabase/public';
import { minutesLabel } from '@/lib/format';
import type { OutletCatalog } from '@/lib/types';
import { BrandMark } from '@/components/BrandMark';
import { CatalogView } from '@/components/CatalogView';
import { PopTitle } from '@/components/Notebook';

type Props = { params: Promise<{ id: string }> };
export const revalidate = 30;
// Kosong = halaman dibuat saat pertama dibuka, lalu disimpan siap-saji (diperbarui tiap 30 detik).
export function generateStaticParams() { return []; }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const load = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const { data } = await supabasePublic().rpc('get_outlet_catalog', { p_outlet_id: id });
  return data as OutletCatalog | null;
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).id);
  return { title: d ? `${d.brand.name} — ${d.outlet.name}` : 'Outlet' };
}

export default async function OutletPage({ params }: Props) {
  const d = await load((await params).id);
  if (!d) notFound();
  const { brand: b, outlet: o } = d;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link href={`/brand/${b.slug}`} className="chip-ink mb-5 inline-flex items-center gap-1 px-3 py-1.5 text-sm"><ChevronLeft size={16} /> Ganti outlet</Link>
      <div className="notebook mb-4">
        <div className="notebook-paper p-5" style={{ background: `linear-gradient(120deg, #FFFDF9 55%, ${b.color}55)` }}>
          <div className="flex flex-wrap items-center gap-4">
            <BrandMark brand={b} size={64} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold uppercase tracking-wider text-plum-soft">{b.name}</p>
              <PopTitle as="h1" className="text-3xl sm:text-4xl">{o.name}</PopTitle>
              <p className="mt-1 flex gap-1 text-sm"><MapPin size={15} className="mt-0.5 shrink-0" /> {o.address}, {[o.district, o.city].filter(Boolean).join(', ')}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
            {o.accepts_pickup && <span className="chip-ink inline-flex items-center gap-1 px-2.5 py-1"><Store size={13} /> Pickup</span>}
            {o.accepts_delivery && <span className="chip-ink inline-flex items-center gap-1 bg-pink-soft px-2.5 py-1"><Bike size={13} /> Delivery</span>}
            <span className="chip-ink inline-flex items-center gap-1 bg-lav-soft px-2.5 py-1"><Users size={13} /> {o.active_count} antrean{o.now_serving ? ` · dilayani ${o.now_serving}` : ''}</span>
            <span className="chip-ink inline-flex items-center gap-1 bg-lav-soft px-2.5 py-1"><Clock size={13} /> {minutesLabel(o.estimate_minutes)}</span>
            {o.queue_paused && <span className="rounded-full border-2 border-plum bg-butter px-2.5 py-1">Antrean sedang dijeda</span>}
          </div>
          {o.info && <p className="hand mt-3 text-lg">{o.info}</p>}
        </div>
      </div>
      <CatalogView categories={d.categories} products={d.products} brandName={b.name} outletId={o.id} />
      {d.products.some((p) => p.is_sample) && <p className="sticker mt-6 bg-butter/70 p-3 text-xs font-semibold">Menu bertanda “contoh” adalah data contoh, bukan harga resmi brand.</p>}
    </div>
  );
}
