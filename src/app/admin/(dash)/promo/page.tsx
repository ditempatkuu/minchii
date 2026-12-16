'use client';
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDate, rupiah } from '@/lib/format';
import type { Promotion } from '@/lib/types';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { useBrands } from '@/components/admin/BrandTabs';
import { must, useLive } from '@/components/admin/hooks';
import { ConfirmDialog, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

type D = Partial<Promotion> & { title: string; discount_type: 'percent' | 'nominal'; discount_value: number };
const toLocal = (iso: string | null | undefined) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16) : '');
const fromLocal = (v: string) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);

export default function PromoPage() { return <RequireRole min="admin"><Promos /></RequireRole>; }

function Promos() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const brands = useBrands();
  const [d, setD] = useState<D | null>(null);
  const [del, setDel] = useState<Promotion | null>(null);
  const { data, loading, reload } = useLive(async () => (await must(sb.from('promotions').select('*').order('created_at', { ascending: false }))) as Promotion[], ['promotions']);

  const save = async () => {
    if (!d) return;
    const code = (d.code ?? '').trim().toUpperCase();
    if (d.title.trim().length < 3) return toast('Judul promo wajib', 'error');
    if (code && !/^[A-Z0-9]{3,20}$/.test(code)) return toast('Kode 3–20 huruf/angka tanpa spasi', 'error');
    if (!(d.discount_value > 0) || (d.discount_type === 'percent' && d.discount_value > 100)) return toast('Nilai diskon tidak valid', 'error');
    const row = {
      code: code || null, title: d.title.trim(), description: d.description?.trim() || null, discount_type: d.discount_type,
      discount_value: Math.round(d.discount_value), max_discount: d.max_discount || null, min_purchase: Math.max(0, Math.round(d.min_purchase ?? 0)),
      brand_ids: d.brand_ids && d.brand_ids.length ? d.brand_ids : null, starts_at: d.starts_at ?? null, ends_at: d.ends_at ?? null,
      usage_limit: d.usage_limit || null, is_active: d.is_active ?? true, show_on_home: d.show_on_home ?? true,
    };
    const r = d.id ? await sb.from('promotions').update(row).eq('id', d.id) : await sb.from('promotions').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Promo disimpan'); setD(null); reload();
  };
  const toggle = async (p: Promotion) => {
    const r = await sb.from('promotions').update({ is_active: !p.is_active }).eq('id', p.id);
    if (r.error) toast(errMsg(r.error), 'error'); else reload();
  };

  return (
    <div>
      <PageHead title="Promo & diskon" desc="Diskon persen/nominal, masa berlaku, minimum belanja, dan brand peserta. Promo tanpa kode diterapkan otomatis."
        action={<button className={btn.primary} onClick={() => setD({ title: '', discount_type: 'percent', discount_value: 10, min_purchase: 0, is_active: true, show_on_home: true })}><Plus size={18} /> Promo baru</button>} />
      {loading && !data ? <Skeleton className="h-64" /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data?.length === 0 && <p className="sticker p-6 text-plum-soft">Belum ada promo.</p>}
          {data?.map((p) => (
            <div key={p.id} className={cn('rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft', !p.is_active && 'opacity-60')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-black">{p.title}</p>
                  <p className="text-sm text-plum-soft">{p.discount_type === 'percent' ? `${p.discount_value}%${p.max_discount ? ` maks ${rupiah(p.max_discount)}` : ''}` : rupiah(p.discount_value)} · min {rupiah(p.min_purchase)}</p>
                </div>
                <span className={cn('rounded-full px-2 py-1 text-xs font-black', p.code ? 'border-2 border-dashed border-pink-deep text-pink-ink' : 'bg-emerald-100 text-emerald-800')}>{p.code ?? 'OTOMATIS'}</span>
              </div>
              <p className="mt-2 text-xs font-bold text-plum-soft">
                {p.brand_ids ? brands.filter((b) => p.brand_ids!.includes(b.id)).map((b) => b.name).join(', ') : 'Semua brand'} · {p.starts_at ? fmtDate(p.starts_at) : 'sekarang'} – {p.ends_at ? fmtDate(p.ends_at) : 'tanpa batas'} · dipakai {p.used_count}{p.usage_limit ? `/${p.usage_limit}` : ''}{p.show_on_home ? ' · tampil di beranda' : ' · tersembunyi'}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <label className="flex items-center gap-1 text-sm font-bold"><input type="checkbox" className="accent-pink-deep" checked={p.is_active} onChange={() => toggle(p)} /> Aktif</label>
                <button className={cn(btn.ghost, 'ml-auto text-sm')} onClick={() => setD({ ...p })}><Pencil size={14} /> Edit</button>
                <button className={cn(btn.ghost, 'text-sm text-red-600')} onClick={() => setDel(p)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!d} onClose={() => setD(null)} title={d?.id ? 'Edit promo' : 'Promo baru'} wide>
        {d && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="mb-1 block text-sm font-extrabold">Judul</span><input className={input} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
            <label className="sm:col-span-2"><span className="mb-1 block text-sm font-extrabold">Deskripsi</span><input className={input} value={d.description ?? ''} onChange={(e) => setD({ ...d, description: e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Kode (kosong = otomatis)</span><input className={cn(input, 'uppercase')} value={d.code ?? ''} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Jenis diskon</span>
              <select className={input} value={d.discount_type} onChange={(e) => setD({ ...d, discount_type: e.target.value as D['discount_type'] })}><option value="percent">Persentase (%)</option><option value="nominal">Nominal (Rp)</option></select></label>
            <label><span className="mb-1 block text-sm font-extrabold">Nilai diskon</span><input type="number" min={1} className={input} value={d.discount_value} onChange={(e) => setD({ ...d, discount_value: +e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Maks. potongan (Rp, opsional)</span><input type="number" min={0} className={input} value={d.max_discount ?? ''} onChange={(e) => setD({ ...d, max_discount: e.target.value ? +e.target.value : null })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Minimum belanja (Rp)</span><input type="number" min={0} className={input} value={d.min_purchase ?? 0} onChange={(e) => setD({ ...d, min_purchase: +e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Kuota pemakaian (opsional)</span><input type="number" min={1} className={input} value={d.usage_limit ?? ''} onChange={(e) => setD({ ...d, usage_limit: e.target.value ? +e.target.value : null })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Mulai (WIB)</span><input type="datetime-local" className={input} value={toLocal(d.starts_at)} onChange={(e) => setD({ ...d, starts_at: fromLocal(e.target.value) })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Berakhir (WIB)</span><input type="datetime-local" className={input} value={toLocal(d.ends_at)} onChange={(e) => setD({ ...d, ends_at: fromLocal(e.target.value) })} /></label>
            <fieldset className="sm:col-span-2">
              <legend className="mb-1 text-sm font-extrabold">Brand peserta (kosong = semua)</legend>
              <div className="flex flex-wrap gap-3">
                {brands.map((b) => (
                  <label key={b.id} className="inline-flex items-center gap-1 text-sm font-bold">
                    <input type="checkbox" className="accent-pink-deep" checked={!!d.brand_ids?.includes(b.id)}
                      onChange={(e) => setD({ ...d, brand_ids: e.target.checked ? [...(d.brand_ids ?? []), b.id] : (d.brand_ids ?? []).filter((x) => x !== b.id) })} /> {b.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={d.is_active ?? true} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Aktif</label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={d.show_on_home ?? true} onChange={(e) => setD({ ...d, show_on_home: e.target.checked })} /> Tampilkan di beranda</label>
            <div className="flex justify-end gap-2 sm:col-span-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} danger title="Hapus promo?" confirmLabel="Hapus" text={`“${del?.title}” akan dihapus. Pesanan lama tetap menyimpan kode promonya.`}
        onClose={() => setDel(null)} onConfirm={async () => {
          const r = await sb.from('promotions').delete().eq('id', del!.id);
          if (r.error) toast(errMsg(r.error), 'error'); else { toast('Promo dihapus'); reload(); }
          setDel(null);
        }} />
    </div>
  );
}
