'use client';
import { useState } from 'react';
import Link from 'next/link';
import { History, KeyRound, Pencil, Plus, Trash2, Wifi } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDate, fmtDateTime } from '@/lib/format';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, OutletSelect, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { ActivityHistory } from '@/components/admin/ActivityHistory';
import { ConfirmDialog, EmptyState, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface Info { id?: string; brand_id: string; outlet_id: string | null; category: string; title: string; content: string; valid_from: string | null; valid_until: string | null; is_active: boolean; notes: string | null; updated_at?: string }

export default function BrandInfoPage() { return <RequireRole min="admin" secret><BrandInfo /></RequireRole>; }

function BrandInfo() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { brands, outlets } = useBrandsOutlets();
  const [brand, setBrand] = useState('');
  const [d, setD] = useState<Info | null>(null);
  const [del, setDel] = useState<Info | null>(null);
  const [hist, setHist] = useState<Info | null>(null);
  const brandId = brand || brands.find((b) => b.slug === 'kopi-kenangan')?.id || brands[0]?.id || '';
  const { data, loading, reload } = useLive(async () => {
    if (!brandId) return { info: [] as Info[], passes: 0, wifi: 0 };
    const [info, p, w] = await Promise.all([
      must(sb.from('brand_information').select('*').eq('brand_id', brandId).order('category').order('updated_at', { ascending: false })),
      sb.from('brand_passes').select('id', { count: 'exact', head: true }).eq('brand_id', brandId).eq('is_active', true),
      sb.from('wifi_passwords').select('id', { count: 'exact', head: true }).eq('brand_id', brandId).eq('is_active', true),
    ]);
    return { info: info as Info[], passes: p.count ?? 0, wifi: w.count ?? 0 };
  }, [], [brandId]);

  const save = async () => {
    if (!d) return;
    if (d.title.trim().length < 2) return toast('Judul wajib diisi', 'error');
    const row = { brand_id: d.brand_id, outlet_id: d.outlet_id || null, category: d.category.trim() || 'Umum', title: d.title.trim(), content: d.content, valid_from: d.valid_from || null, valid_until: d.valid_until || null, is_active: d.is_active, notes: d.notes?.trim() || null };
    const r = d.id ? await sb.from('brand_information').update(row).eq('id', d.id) : await sb.from('brand_information').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Informasi disimpan'); setD(null); reload();
  };
  const oName = (id: string | null) => outlets.find((o) => o.id === id)?.name;
  const groups = (data?.info ?? []).reduce<Record<string, Info[]>>((a, i) => { (a[i.category] ??= []).push(i); return a; }, {});

  return (
    <div>
      <PageHead title="Brand Information" desc="Catatan internal per brand & outlet. Tidak pernah tampil ke customer."
        action={<button className={btn.primary} onClick={() => setD({ brand_id: brandId, outlet_id: null, category: 'Umum', title: '', content: '', valid_from: null, valid_until: null, is_active: true, notes: '' })}><Plus size={18} /> Tambah informasi</button>} />
      <div className="sticker mb-4 flex flex-wrap items-center gap-3 p-3">
        <BrandSelect brands={brands} value={brandId} onChange={setBrand} all={null} />
        <Link href="/admin/pass" className="chip-ink inline-flex items-center gap-1 px-3 py-1.5 text-sm"><KeyRound size={15} /> {data?.passes ?? 0} pass aktif</Link>
        <Link href="/admin/wifi" className="chip-ink inline-flex items-center gap-1 px-3 py-1.5 text-sm"><Wifi size={15} /> {data?.wifi ?? 0} password Wi-Fi aktif</Link>
      </div>
      {loading && !data ? <Skeleton className="h-60" /> : !data?.info.length ? <EmptyState title="Belum ada informasi" text="Simpan info khusus brand/outlet di sini, mis. aturan outlet atau catatan operasional." /> : (
        <div className="space-y-5">
          {Object.entries(groups).map(([cat, items]) => (
            <section key={cat}>
              <h2 className="mb-2 font-display text-xl font-extrabold">{cat}</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {items.map((i) => (
                  <article key={i.id} className={cn('sticker p-4', !i.is_active && 'opacity-60')}>
                    <div className="flex items-start justify-between gap-2"><p className="font-display text-lg font-extrabold">{i.title}</p>{!i.is_active && <span className="text-xs font-black">nonaktif</span>}</div>
                    {oName(i.outlet_id) && <p className="text-xs font-bold text-plum-soft">Outlet: {oName(i.outlet_id)}</p>}
                    <p className="mt-1 whitespace-pre-line text-sm">{i.content}</p>
                    {(i.valid_from || i.valid_until) && <p className="mt-1 text-xs">Berlaku {i.valid_from ? fmtDate(i.valid_from) : '—'} s/d {i.valid_until ? fmtDate(i.valid_until) : '—'}</p>}
                    {i.notes && <p className="hand mt-1 text-base">Catatan: {i.notes}</p>}
                    <p className="mt-1 text-[11px] text-plum-soft">Diperbarui {fmtDateTime(i.updated_at)}</p>
                    <div className="mt-2 flex gap-1">
                      <button className={cn(btn.ghost, 'text-sm')} onClick={() => setD({ ...i })}><Pencil size={14} /> Edit</button>
                      <button className={cn(btn.ghost, 'text-sm')} onClick={() => setHist(i)}><History size={14} /> Riwayat</button>
                      <button aria-label="Hapus" className={cn(btn.ghost, 'ml-auto text-sm text-red-600')} onClick={() => setDel(i)}><Trash2 size={14} /></button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <Modal open={!!d} onClose={() => setD(null)} wide title={d?.id ? 'Edit informasi' : 'Tambah informasi'}>
        {d && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-extrabold">Brand<div className="mt-1"><BrandSelect brands={brands} value={d.brand_id} onChange={(v) => setD({ ...d, brand_id: v, outlet_id: null })} all={null} /></div></label>
            <label className="text-sm font-extrabold">Outlet (opsional)<div className="mt-1"><OutletSelect outlets={outlets} brandId={d.brand_id} value={d.outlet_id ?? ''} onChange={(v) => setD({ ...d, outlet_id: v || null })} all="Semua outlet" /></div></label>
            <label className="text-sm font-extrabold">Kategori<input className={cn(input, 'mt-1')} list="cats" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })} />
              <datalist id="cats"><option>Umum</option><option>Info outlet</option><option>Operasional</option><option>Promo internal</option></datalist></label>
            <label className="text-sm font-extrabold">Judul<input className={cn(input, 'mt-1')} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
            <label className="text-sm font-extrabold sm:col-span-2">Isi<textarea className={cn(input, 'mt-1')} rows={5} value={d.content} onChange={(e) => setD({ ...d, content: e.target.value })} /></label>
            <label className="text-sm font-extrabold">Berlaku dari<input type="date" className={cn(input, 'mt-1')} value={d.valid_from ?? ''} onChange={(e) => setD({ ...d, valid_from: e.target.value || null })} /></label>
            <label className="text-sm font-extrabold">Berlaku sampai<input type="date" className={cn(input, 'mt-1')} value={d.valid_until ?? ''} onChange={(e) => setD({ ...d, valid_until: e.target.value || null })} /></label>
            <label className="text-sm font-extrabold sm:col-span-2">Catatan admin<input className={cn(input, 'mt-1')} value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value })} /></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={d.is_active} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Aktif</label>
            <div className="flex justify-end gap-2 sm:col-span-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} danger title="Hapus informasi?" confirmLabel="Hapus" text="Penghapusan tercatat di riwayat aktivitas."
        onClose={() => setDel(null)} onConfirm={async () => { const r = await sb.from('brand_information').delete().eq('id', del!.id!); if (r.error) toast(errMsg(r.error), 'error'); else { toast('Dihapus'); reload(); } setDel(null); }} />
      <ActivityHistory table="brand_information" recordId={hist?.id ?? null} title={hist?.title ?? ''} onClose={() => setHist(null)} />
    </div>
  );
}
