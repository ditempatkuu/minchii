import Link from 'next/link';
import type { Metadata } from 'next';
import { getBrands } from '@/lib/data';
import { BrandMark } from '@/components/BrandMark';
import { PopTitle } from '@/components/Notebook';

export const metadata: Metadata = { title: 'Brand' };

export default async function BrandsPage() {
  const brands = await getBrands();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PopTitle as="h1" className="text-4xl">Pilih brand</PopTitle>
      <p className="hand mb-6 mt-1 text-xl">Setelah memilih brand, kamu bisa pilih kota & cabang outlet mana pun.</p>
      <Link href="/outlet-terdekat" className="sticker mb-5 flex items-center gap-3 bg-lav-soft p-4 font-extrabold"><span aria-hidden>📍</span> Cari outlet terdekat dari semua brand →</Link>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((b) => (
          <Link key={b.id} href={`/brand/${b.slug}`} className="sticker group overflow-hidden transition hover:-translate-y-1">
            <div className="relative h-24 border-b-[2.5px] border-plum" style={{ background: b.banner_url ? undefined : `repeating-linear-gradient(45deg, ${b.color}66 0 14px, #FFFDF9 14px 28px)` }}>
              {b.banner_url && <img src={b.banner_url} alt="" className="h-full w-full object-cover" />}
              <div className="absolute -bottom-7 left-5"><BrandMark brand={b} size={60} /></div>
            </div>
            <div className="p-5 pt-9">
              <p className="font-display text-2xl font-extrabold">{b.name}</p>
              <p className="hand text-lg text-plum-soft">{b.tagline}</p>
              <span className={`mt-3 inline-block rounded-full border-2 border-plum px-3 py-1 text-xs font-black ${b.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{b.is_available ? 'Pilih outlet →' : 'Sementara tidak menerima pesanan'}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
