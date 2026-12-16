'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn } from '@/lib/format';
import type { Brand } from '@/lib/types';

export function useBrands() {
  const [brands, setBrands] = useState<Brand[]>([]);
  useEffect(() => { supabaseBrowser().from('brands').select('*').order('sort_order').then(({ data }) => setBrands((data as Brand[]) ?? [])); }, []);
  return brands;
}

export function BrandTabs({ brands, value, onChange }: { brands: Brand[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
      {brands.map((b) => (
        <button key={b.id} role="tab" aria-selected={value === b.id} onClick={() => onChange(b.id)}
          className={cn('flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold transition', value === b.id ? 'bg-night text-white' : 'bg-white ring-1 ring-lav-soft hover:bg-lav-soft')}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.color }} /> {b.name}{!b.is_active && ' (nonaktif)'}
        </button>
      ))}
    </div>
  );
}
