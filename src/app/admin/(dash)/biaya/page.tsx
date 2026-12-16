'use client';
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, rupiah } from '@/lib/format';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, OutletSelect, selCls, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { EmptyState, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface Rule { id?: string; name: string; brand_id: string | null; outlet_id: string | null; fulfillment: 'pickup' | 'delivery' | null; service_fee_flat: number; service_fee_per_cup: number; extra_fee: number; extra_fee_label: string | null; min_transaction: number; is_active: boolean }

export default function FeesPage() { return <RequireRole min="admin"><Fees /></RequireRole>; }

function Fees() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { brands, outlets } = useBrandsOutlets();
  const [d, setD] = useState<Rule | null>(null);
  const { data, loading, reload } = useLive(async () => (await must(sb.from('fee_rules').select('*').order('created_at'))) as Rule[], ['fee_rules'] as string[]);
  const save = async () => {
    if (!d) return;
    const row = { ...d, name: d.name.trim() || 'Aturan biaya', brand_id: d.brand_id || null, outlet_id: d.outlet_id || null, fulfillment: d.fulfillment || null, extra_fee_label: d.extra_fee_label?.trim() || null };
    delete (row as Partial<Rule>).id;
    const r = d.id ? await sb.from('fee_rules').update(row).eq('id', d.id) : await sb.from('fee_rules').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Aturan biaya disimpan'); setD(null); reload();
  };
  const remove = async (r: Rule) => { const x = await sb.from('fee_rules').delete().eq('id', r.id!); if (x.error) toast(errMsg(x.error), 'error'); else reload(); };
  const scope = (r: Rule) => [r.outlet_id ? `Outlet ${outlets.find((o) => o.id === r.outlet_id)?.name ?? ''}` : r.brand_id ? `Brand ${brands.find((b) => b.id === r.brand_id)?.name ?? ''}` : 'Semua brand', r.fulfillment ? (r.fulfillment === 'delivery' ? 'Delivery' : 'Pickup') : 'Semua metode'].join(' · ');
  const num = (k: keyof Rule, label: string) => d && <label className="text-sm font-extrabold">{label}<input type="number" min={0} className={cn(input, 'mt-1')} value={d[k] as number} onChange={(e) => setD({ ...d, [k]: Math.max(0, +e.target.value) })} /></label>;

  return (
    <div>
      <PageHead title="Biaya & minimum transaksi" desc="Aturan paling spesifik dipakai per sub-pesanan: outlet > brand > umum, metode spesifik > semua metode."
        action={<button className={btn.primary} onClick={() => setD({ name: '', brand_id: null, outlet_id: null, fulfillment: null, service_fee_flat: 0, service_fee_per_cup: 0, extra_fee: 0, extra_fee_label: '', min_transaction: 0, is_active: true })}><Plus size={18} /> Aturan baru</button>} />
      <p className="sticker mb-4 bg-butter/70 p-3 text-sm">Biaya pengiriman diatur per outlet & area di menu <b>Outlet → Area & ongkir</b>. Promo & diskon di menu <b>Promo</b>.</p>
      {loading && !data ? <Skeleton className="h-40" /> : !data?.length ? <EmptyState title="Belum ada aturan biaya" text="Tanpa aturan, biaya jasa memakai pengaturan lama (per cup di Pengaturan)." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((r) => (
            <article key={r.id} className={cn('sticker p-4', !r.is_active && 'opacity-60')}>
              <p className="font-display text-lg font-extrabold">{r.name}</p>
              <p className="text-xs font-bold text-plum-soft">{scope(r)}</p>
              <p className="mt-2 text-sm">Jasa: {rupiah(r.service_fee_flat)} + {rupiah(r.service_fee_per_cup)}/cup{r.extra_fee ? ` · ${r.extra_fee_label || 'Tambahan'} ${rupiah(r.extra_fee)}` : ''}{r.min_transaction ? ` · min. ${rupiah(r.min_transaction)}` : ''}</p>
              <div className="mt-2 flex gap-1"><button className={cn(btn.ghost, 'text-sm')} onClick={() => setD({ ...r })}><Pencil size={14} /> Edit</button><button aria-label="Hapus" className={cn(btn.ghost, 'ml-auto text-sm text-red-600')} onClick={() => remove(r)}><Trash2 size={14} /></button></div>
            </article>
          ))}
        </div>
      )}
      <Modal open={!!d} onClose={() => setD(null)} wide title={d?.id ? 'Edit aturan' : 'Aturan biaya baru'}>
        {d && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-extrabold sm:col-span-2">Nama<input className={cn(input, 'mt-1')} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
            <label className="text-sm font-extrabold">Brand<div className="mt-1"><BrandSelect brands={brands} value={d.brand_id ?? ''} onChange={(v) => setD({ ...d, brand_id: v || null, outlet_id: null })} /></div></label>
            <label className="text-sm font-extrabold">Outlet<div className="mt-1"><OutletSelect outlets={outlets} brandId={d.brand_id ?? undefined} value={d.outlet_id ?? ''} onChange={(v) => setD({ ...d, outlet_id: v || null })} /></div></label>
            <label className="text-sm font-extrabold">Metode penerimaan<select className={cn(selCls, 'mt-1 block w-full')} value={d.fulfillment ?? ''} onChange={(e) => setD({ ...d, fulfillment: (e.target.value || null) as Rule['fulfillment'] })}><option value="">Semua</option><option value="pickup">Pickup</option><option value="delivery">Delivery</option></select></label>
            {num('min_transaction', 'Minimum transaksi (Rp)')}
            {num('service_fee_flat', 'Biaya jasa per sub-pesanan (Rp)')}
            {num('service_fee_per_cup', 'Biaya jasa per cup (Rp)')}
            {num('extra_fee', 'Biaya tambahan (Rp)')}
            <label className="text-sm font-extrabold">Label biaya tambahan<input className={cn(input, 'mt-1')} value={d.extra_fee_label ?? ''} onChange={(e) => setD({ ...d, extra_fee_label: e.target.value })} placeholder="Mis. Kemasan" /></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={d.is_active} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Aktif</label>
            <div className="flex justify-end gap-2 sm:col-span-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
