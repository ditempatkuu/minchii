import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { supabaseServer } from '@/lib/supabase/server';
import { BrandMark } from '@/components/BrandMark';
import { ProductCard } from '@/components/ProductCard';
import { PopTitle } from '@/components/Notebook';
import { EmptyState } from '@/components/ui';

export const metadata: Metadata = { title: 'Cari brand & menu' };
type R = { brands: { id: string; slug: string; name: string; color: string; logo_url: string | null; tagline: string | null }[];
  products: { id: string; name: string; price: number; reference_price?: number | null; image_url: string | null; art_color: string; is_sample: boolean; brand_slug: string; brand_name: string; category: string | null }[] };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 60);
  let r: R | null = null;
  if (q.length >= 2) { const sb = await supabaseServer(); r = (await sb.rpc('search_catalog', { p_q: q })).data as R | null; }
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PopTitle as="h1" className="text-4xl">Cari</PopTitle>
      <form className="mt-4 flex max-w-xl gap-2" role="search">
        <label className="relative flex-1"><span className="sr-only">Kata kunci</span>
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-plum-soft" />
          <input name="q" defaultValue={q} minLength={2} required autoFocus placeholder="Brand, menu, atau kategori" className="w-full rounded-full border-[2.5px] border-plum bg-cream py-3 pl-11 pr-4 text-base outline-none focus:ring-4 focus:ring-lav" />
        </label>
        <button className="rounded-full border-[2.5px] border-plum bg-pink px-5 font-extrabold shadow-pop">Cari</button>
      </form>
      <p className="mt-3 text-sm"><Link href="/outlet-terdekat" className="font-bold underline">Cari outlet terdekat dari lokasimu →</Link></p>
      {r && (
        <div className="mt-8 space-y-8">
          {r.brands.length > 0 && (
            <section><h2 className="mb-3 font-display text-2xl font-extrabold">Brand</h2>
              <div className="flex flex-wrap gap-3">{r.brands.map((b) => (
                <Link key={b.id} href={`/brand/${b.slug}`} className="sticker flex items-center gap-3 px-4 py-3"><BrandMark brand={b} size={40} /><span className="font-extrabold">{b.name}</span></Link>
              ))}</div></section>
          )}
          <section><h2 className="mb-3 font-display text-2xl font-extrabold">Menu ({r.products.length})</h2>
            {r.products.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {r.products.map((p) => <ProductCard key={p.id} href={`/brand/${p.brand_slug}?produk=${p.id}`} name={p.name} price={p.price} referencePrice={p.reference_price} image_url={p.image_url} art_color={p.art_color} is_sample={p.is_sample} brandName={p.brand_name} description={p.category} priceLabel="mulai" />)}
              </div>
            ) : <EmptyState title="Menu tidak ditemukan" text="Coba kata lain, misalnya “kopi” atau “tea”." />}
            <p className="mt-3 text-xs text-plum-soft">Setelah memilih menu, kamu akan diminta memilih outlet (harga bisa berbeda per outlet).</p>
          </section>
        </div>
      )}
    </div>
  );
}
