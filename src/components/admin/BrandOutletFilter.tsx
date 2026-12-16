'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { Brand, OutletRow } from '@/lib/types';

export function useBrandsOutlets() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [outlets, setOutlets] = useState<OutletRow[]>([]);
  const reload = () => {
    const sb = supabaseBrowser();
    sb.from('brands').select('*').order('sort_order').then(({ data }) => setBrands((data as Brand[]) ?? []));
    // dibaca per 1.000 baris (batas Supabase), karena outlet bisa lebih dari seribu
    (async () => {
      const all: OutletRow[] = [];
      for (let from = 0; ; from += 1000) {
        const { data } = await sb.from('outlets').select('*').order('city').order('name').order('id').range(from, from + 999);
        const part = (data as OutletRow[]) ?? []; all.push(...part); if (part.length < 1000) break;
      }
      setOutlets(all);
    })();
  };
  useEffect(reload, []);
  return { brands, outlets, reload };
}

export const selCls = 'rounded-2xl border-2 border-plum/40 bg-white px-3 py-2.5 text-sm font-bold outline-none focus:border-plum';

export function BrandSelect({ brands, value, onChange, all = 'Semua brand' }: { brands: Brand[]; value: string; onChange: (v: string) => void; all?: string | null }) {
  return (
    <select aria-label="Brand" className={selCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {all !== null && <option value="">{all}</option>}
      {brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.is_active ? '' : ' (nonaktif)'}</option>)}
    </select>
  );
}
export function OutletSelect({ outlets, brandId, value, onChange, all = 'Semua outlet' }: { outlets: OutletRow[]; brandId?: string; value: string; onChange: (v: string) => void; all?: string | null }) {
  return (
    <select aria-label="Outlet" className={selCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {all !== null && <option value="">{all}</option>}
      {outlets.filter((o) => !brandId || o.brand_id === brandId).map((o) => <option key={o.id} value={o.id}>{o.name} — {o.city}</option>)}
    </select>
  );
}
