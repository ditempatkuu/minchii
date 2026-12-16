'use client';
import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Category, ProductSummary } from '@/lib/types';
import { cn } from '@/lib/format';
import { ProductCard } from './ProductCard';
import { EmptyState, input } from './ui';

export function CatalogView({ categories, products, brandName, outletId }: {
  categories: Category[]; products: (ProductSummary & { available?: boolean })[]; brandName: string; outletId: string;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const usedCats = categories.filter((c) => products.some((p) => p.category_id === c.id));
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) => (cat === 'all' || p.category_id === cat) && (!s || p.name.toLowerCase().includes(s) || (p.description ?? '').toLowerCase().includes(s)));
  }, [products, q, cat]);

  return (
    <div>
      <div className="sticky top-16 z-30 -mx-4 px-4 pb-3 pt-2">
        <label className="relative block">
          <span className="sr-only">Cari menu</span>
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-plum-soft" />
          <input className={cn(input, 'rounded-full border-[2.5px] border-plum pl-11 pr-10')} placeholder={`Cari menu ${brandName}…`} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button aria-label="Hapus pencarian" onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 hover:bg-lav-soft"><X size={16} /></button>}
        </label>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Kategori">
          {[{ id: 'all', name: 'Semua' }, ...usedCats].map((c) => (
            <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
              className={cn('shrink-0 rounded-full border-2 border-plum px-4 py-2 text-sm font-extrabold transition', cat === c.id ? 'bg-pink shadow-pop' : 'bg-cream')}>
              {c.name}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? <EmptyState title="Menu tidak ditemukan" text="Coba kata kunci atau kategori lain ya." /> : (
        <div className="mt-2 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => (
            <ProductCard key={p.id} href={`/menu/${p.id}?outlet=${outletId}`} name={p.name} price={p.price} referencePrice={p.reference_price} image_url={p.image_url} art_color={p.art_color}
              is_sample={p.is_sample} description={p.description} popular={p.is_popular} available={p.available !== false} />
          ))}
        </div>
      )}
    </div>
  );
}
