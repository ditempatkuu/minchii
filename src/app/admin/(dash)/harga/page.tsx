'use client';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, History, Save } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, rupiah } from '@/lib/format';
import type { Product } from '@/lib/types';
import { PageHead, RequireRole, useAdmin } from '@/components/admin/AdminShell';
import { BrandTabs, useBrands } from '@/components/admin/BrandTabs';
import { must, useLive } from '@/components/admin/hooks';
import { Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface PH { id: string; product_id: string; old_price: number | null; new_price: number | null; old_reference: number | null; new_reference: number | null; changed_by: string | null; changed_at: string }

export default function PricePage() { return <RequireRole min="admin"><Prices /></RequireRole>; }

function Prices() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { can } = useAdmin();
  const brands = useBrands();
  const [brandId, setBrandId] = useState('');
  const [edits, setEdits] = useState<Record<string, { price?: number; ref?: number | null }>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!brandId && brands[0]) setBrandId(brands[0].id); }, [brands, brandId]);
  useEffect(() => setEdits({}), [brandId]);
  const brand = brands.find((b) => b.id === brandId);

  const { data, loading, reload } = useLive(async () => {
    if (!brandId) return null;
    const products = (await must(sb.from('products').select('*').eq('brand_id', brandId).order('sort_order').order('name'))) as Product[];
    const ids = products.map((p) => p.id);
    const hist = ids.length ? (await must(sb.from('price_history').select('*').in('product_id', ids).order('changed_at', { ascending: false }).limit(60))) as PH[] : [];
    return { products, hist };
  }, ['products'], [brandId]);

  const names = useMemo(() => Object.fromEntries((data?.products ?? []).map((p) => [p.id, p.name])), [data]);
  const dirty = Object.keys(edits).filter((id) => {
    const p = data?.products.find((x) => x.id === id);
    return p && ((edits[id].price !== undefined && edits[id].price !== p.price) || (edits[id].ref !== undefined && edits[id].ref !== p.reference_price));
  });

  const saveAll = async () => {
    if (!data) return;
    setSaving(true);
    let ok = 0; const errs: string[] = [];
    for (const id of dirty) {
      const p = data.products.find((x) => x.id === id)!;
      const patch: Record<string, number | null> = {};
      if (edits[id].price !== undefined) patch.price = Math.max(0, Math.round(edits[id].price!));
      if (can('owner') && edits[id].ref !== undefined) patch.reference_price = edits[id].ref ?? null;
      const { error } = await sb.from('products').update(patch).eq('id', id);
      if (error) errs.push(`${p.name}: ${errMsg(error)}`); else ok++;
    }
    setSaving(false);
    if (ok) toast(`${ok} harga diperbarui`);
    if (errs.length) toast(errs[0], 'error');
    setEdits({}); reload();
  };

  return (
    <div>
      <PageHead title="Manajemen harga" desc="Ubah harga tanpa mengedit kode. Semua perubahan tercatat di riwayat."
        action={<button className={btn.primary} disabled={!dirty.length || saving} onClick={saveAll}><Save size={18} /> {saving ? 'Menyimpan…' : `Simpan ${dirty.length || ''} perubahan`}</button>} />
      <BrandTabs brands={brands} value={brandId} onChange={setBrandId} />
      {brand?.price_cap_enabled && (
        <p className="mb-4 flex items-start gap-2 rounded-2xl bg-butter p-3 text-sm font-bold">
          <AlertTriangle size={18} className="shrink-0" /> Batas harga aktif untuk {brand.name}: harga jual tidak boleh lebih tinggi dari harga referensi (isi dari daftar promo resmi brand). Database menolak kenaikan di atas referensi.
        </p>
      )}
      {loading && !data ? <Skeleton className="h-72" /> : data && (
        <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <div className="overflow-x-auto sticker">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-lav-soft/60 text-left text-xs uppercase tracking-wider text-plum-soft">
                <tr><th className="p-3">Produk</th><th className="p-3">Harga jual</th><th className="p-3">Referensi</th><th className="p-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-lav-soft">
                {data.products.map((p) => {
                  const price = edits[p.id]?.price ?? p.price;
                  const ref = edits[p.id]?.ref !== undefined ? edits[p.id].ref : p.reference_price;
                  const over = brand?.price_cap_enabled && ref != null && price > ref;
                  return (
                    <tr key={p.id} className={cn(!p.is_active && 'opacity-60')}>
                      <td className="p-3 font-bold">{p.name}{p.is_sample && <span className="ml-1 rounded-full bg-butter px-1.5 text-[10px]">contoh</span>}</td>
                      <td className="p-3"><input type="number" min={0} aria-label={`Harga ${p.name}`} className={cn(input, 'w-32 px-3 py-2', over && 'border-red-400')} value={price}
                        onChange={(e) => setEdits((s) => ({ ...s, [p.id]: { ...s[p.id], price: +e.target.value } }))} /></td>
                      <td className="p-3"><input type="number" min={0} aria-label={`Referensi ${p.name}`} disabled={!can('owner')} className={cn(input, 'w-32 px-3 py-2')} value={ref ?? ''}
                        onChange={(e) => setEdits((s) => ({ ...s, [p.id]: { ...s[p.id], ref: e.target.value === '' ? null : +e.target.value } }))} /></td>
                      <td className="p-3 text-xs font-bold">{over ? <span className="text-red-600">Melebihi referensi</span> : edits[p.id] && dirty.includes(p.id) ? <span className="text-amber-600">Belum disimpan</span> : <span className="text-emerald-700">OK</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <aside className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft">
            <h2 className="mb-2 flex items-center gap-2 font-black"><History size={18} /> Riwayat perubahan</h2>
            <ul className="max-h-[520px] space-y-2 overflow-y-auto text-sm">
              {data.hist.length === 0 && <li className="text-plum-soft">Belum ada riwayat.</li>}
              {data.hist.map((h) => (
                <li key={h.id} className="rounded-2xl bg-cream p-2">
                  <p className="font-bold">{names[h.product_id]}</p>
                  {h.old_price !== h.new_price && <p>{h.old_price == null ? 'Dibuat' : rupiah(h.old_price)} → <b>{rupiah(h.new_price)}</b></p>}
                  {h.old_reference !== h.new_reference && <p className="text-xs text-plum-soft">Referensi: {h.old_reference == null ? '—' : rupiah(h.old_reference)} → {h.new_reference == null ? '—' : rupiah(h.new_reference)}</p>}
                  <p className="text-xs text-plum-soft">{fmtDateTime(h.changed_at)}{h.changed_by ? '' : ' · sistem'}</p>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
