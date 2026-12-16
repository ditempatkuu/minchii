'use client';
import { useState } from 'react';
import { Eye, EyeOff, History, Pencil, Plus } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDate } from '@/lib/format';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, OutletSelect, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { ActivityHistory } from '@/components/admin/ActivityHistory';
import { EmptyState, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface Pass { id?: string; brand_id: string; outlet_id: string | null; label: string; pass_code: string; valid_from: string | null; valid_until: string | null; is_active: boolean; notes: string | null; updated_at?: string }
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export default function PassPage() { return <RequireRole min="admin" secret><Passes /></RequireRole>; }

function Passes() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { brands, outlets } = useBrandsOutlets();
  const [brand, setBrand] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [d, setD] = useState<Pass | null>(null);
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [hist, setHist] = useState<Pass | null>(null);
  const kk = brands.find((b) => b.slug === 'kopi-kenangan');

  const { data, loading, reload } = useLive(async () => {
    let q = sb.from('brand_passes').select('*').order('is_active', { ascending: false }).order('valid_until', { ascending: true, nullsFirst: false });
    if (brand) q = q.eq('brand_id', brand);
    if (!showInactive) q = q.eq('is_active', true);
    return (await must(q)) as Pass[];
  }, [], [brand, showInactive]);

  const save = async () => {
    if (!d) return;
    if (!d.brand_id || !d.label.trim() || !d.pass_code.trim()) return toast('Brand, label, dan kode pass wajib diisi', 'error');
    const row = { brand_id: d.brand_id, outlet_id: d.outlet_id || null, label: d.label.trim(), pass_code: d.pass_code.trim(), valid_from: d.valid_from || null, valid_until: d.valid_until || null, is_active: d.is_active, notes: d.notes?.trim() || null };
    const r = d.id ? await sb.from('brand_passes').update(row).eq('id', d.id) : await sb.from('brand_passes').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Pass disimpan'); setD(null); reload();
  };
  const toggle = async (p: Pass) => { const r = await sb.from('brand_passes').update({ is_active: !p.is_active }).eq('id', p.id!); if (r.error) toast(errMsg(r.error), 'error'); else reload(); };
  const bName = (id: string) => brands.find((b) => b.id === id)?.name ?? '';
  const oName = (id: string | null) => outlets.find((o) => o.id === id)?.name;

  return (
    <div>
      <PageHead title="Pass Management" desc="Hanya menyimpan pass yang benar-benar dimasukkan admin. Tidak pernah tampil di halaman customer."
        action={<button className={btn.primary} onClick={() => setD({ brand_id: brand || kk?.id || brands[0]?.id || '', outlet_id: null, label: '', pass_code: '', valid_from: today(), valid_until: null, is_active: true, notes: '' })}><Plus size={18} /> Tambah pass</button>} />
      <div className="sticker mb-4 flex flex-wrap items-center gap-2 p-3">
        <BrandSelect brands={brands} value={brand} onChange={setBrand} />
        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-pink-deep" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Tampilkan nonaktif</label>
      </div>
      {loading && !data ? <Skeleton className="h-60" /> : !data?.length ? <EmptyState title="Belum ada pass" text="Tambahkan pass yang sudah kamu miliki." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((p) => {
            const expired = p.valid_until && p.valid_until < today();
            return (
              <article key={p.id} className={cn('sticker p-4', (!p.is_active || expired) && 'opacity-70')}>
                <div className="flex items-start justify-between gap-2">
                  <div><p className="text-xs font-extrabold uppercase text-plum-soft">{bName(p.brand_id)}{oName(p.outlet_id) ? ` · ${oName(p.outlet_id)}` : ''}</p><p className="font-display text-lg font-extrabold">{p.label}</p></div>
                  <span className={cn('rounded-full border-2 border-plum px-2 py-0.5 text-xs font-black', p.is_active && !expired ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100')}>{expired ? 'Kedaluwarsa' : p.is_active ? 'Aktif' : 'Nonaktif'}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <code className="flex-1 break-all rounded-xl border-2 border-dashed border-plum bg-lav-soft px-3 py-2 font-mono text-sm">{reveal[p.id!] ? p.pass_code : '•'.repeat(Math.min(p.pass_code.length, 12))}</code>
                  <button aria-label={reveal[p.id!] ? 'Sembunyikan' : 'Tampilkan'} className="chip-ink p-2" onClick={() => setReveal((r) => ({ ...r, [p.id!]: !r[p.id!] }))}>{reveal[p.id!] ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                </div>
                <p className="mt-2 text-xs">Berlaku: {p.valid_from ? fmtDate(p.valid_from) : '—'} s/d {p.valid_until ? fmtDate(p.valid_until) : 'tanpa batas'}</p>
                {p.notes && <p className="hand mt-1 text-base">{p.notes}</p>}
                <div className="mt-3 flex gap-1">
                  <button className={cn(btn.ghost, 'text-sm')} onClick={() => setD({ ...p })}><Pencil size={14} /> Edit</button>
                  <button className={cn(btn.ghost, 'text-sm')} onClick={() => toggle(p)}>{p.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                  <button className={cn(btn.ghost, 'ml-auto text-sm')} onClick={() => setHist(p)}><History size={14} /> Riwayat</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Modal open={!!d} onClose={() => setD(null)} title={d?.id ? 'Edit pass' : 'Tambah pass'}>
        {d && (
          <div className="space-y-3">
            <label className="block text-sm font-extrabold">Brand<div className="mt-1"><BrandSelect brands={brands} value={d.brand_id} onChange={(v) => setD({ ...d, brand_id: v, outlet_id: null })} all={null} /></div></label>
            <label className="block text-sm font-extrabold">Outlet (opsional)<div className="mt-1"><OutletSelect outlets={outlets} brandId={d.brand_id} value={d.outlet_id ?? ''} onChange={(v) => setD({ ...d, outlet_id: v || null })} all="Semua outlet" /></div></label>
            <label className="block text-sm font-extrabold">Label<input className={cn(input, 'mt-1')} value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} placeholder="Mis. Pass bulanan #1" /></label>
            <label className="block text-sm font-extrabold">Kode / isi pass<input className={cn(input, 'mt-1 font-mono')} value={d.pass_code} onChange={(e) => setD({ ...d, pass_code: e.target.value })} autoComplete="off" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm font-extrabold">Berlaku dari<input type="date" className={cn(input, 'mt-1')} value={d.valid_from ?? ''} onChange={(e) => setD({ ...d, valid_from: e.target.value || null })} /></label>
              <label className="text-sm font-extrabold">Berlaku sampai<input type="date" className={cn(input, 'mt-1')} value={d.valid_until ?? ''} onChange={(e) => setD({ ...d, valid_until: e.target.value || null })} /></label>
            </div>
            <label className="block text-sm font-extrabold">Catatan admin<textarea className={cn(input, 'mt-1')} rows={2} value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value })} /></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={d.is_active} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Aktif</label>
            <div className="flex justify-end gap-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>
      <ActivityHistory table="brand_passes" recordId={hist?.id ?? null} title={hist?.label ?? ''} onClose={() => setHist(null)} />
    </div>
  );
}
