'use client';
import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, rupiah } from '@/lib/format';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { BrandTabs, useBrands } from '@/components/admin/BrandTabs';
import { must, useLive } from '@/components/admin/hooks';
import { ConfirmDialog, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface G { id?: string; brand_id: string; name: string; selection: 'single' | 'multi'; is_required: boolean; max_select: number | null; is_active: boolean; sort_order: number }
interface O { id?: string; group_id: string; product_id: string | null; label: string; price_delta: number; is_default: boolean; is_active: boolean; sort_order: number }

export default function VariantPage() { return <RequireRole min="admin"><Variants /></RequireRole>; }

function Variants() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const brands = useBrands();
  const [brandId, setBrandId] = useState('');
  const [g, setG] = useState<G | null>(null);
  const [o, setO] = useState<O | null>(null);
  const [del, setDel] = useState<{ table: 'variant_groups' | 'product_variants'; id: string; name: string } | null>(null);
  useEffect(() => { if (!brandId && brands[0]) setBrandId(brands[0].id); }, [brands, brandId]);

  const { data, loading, reload } = useLive(async () => {
    if (!brandId) return null;
    const groups = (await must(sb.from('variant_groups').select('*').eq('brand_id', brandId).order('sort_order'))) as G[];
    const ids = groups.map((x) => x.id!);
    const [opts, prods] = await Promise.all([
      ids.length ? must(sb.from('product_variants').select('*').in('group_id', ids).order('sort_order')) : Promise.resolve([]),
      must(sb.from('products').select('id,name').eq('brand_id', brandId).order('name')),
    ]);
    return { groups, opts: opts as O[], prods: prods as { id: string; name: string }[] };
  }, ['products'], [brandId]);

  const saveG = async () => {
    if (!g || !g.name.trim()) return toast('Nama grup wajib', 'error');
    const row = { brand_id: brandId, name: g.name.trim(), selection: g.selection, is_required: g.is_required, max_select: g.selection === 'multi' ? g.max_select : null, is_active: g.is_active, sort_order: g.sort_order };
    const r = g.id ? await sb.from('variant_groups').update(row).eq('id', g.id) : await sb.from('variant_groups').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Grup disimpan'); setG(null); reload();
  };
  const saveO = async () => {
    if (!o || !o.label.trim()) return toast('Label wajib', 'error');
    const row = { group_id: o.group_id, product_id: o.product_id || null, label: o.label.trim(), price_delta: Math.round(o.price_delta || 0), is_default: o.is_default, is_active: o.is_active, sort_order: o.sort_order };
    const r = o.id ? await sb.from('product_variants').update(row).eq('id', o.id) : await sb.from('product_variants').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Pilihan disimpan'); setO(null); reload();
  };
  const toggleO = async (x: O, patch: Partial<O>) => {
    const r = await sb.from('product_variants').update(patch).eq('id', x.id!);
    if (r.error) toast(errMsg(r.error), 'error'); else reload();
  };

  return (
    <div>
      <PageHead title="Varian produk" desc="Atur ukuran, gula, es, topping, dan grup lain per brand — tanpa mengubah kode."
        action={brandId && <button className={btn.primary} onClick={() => setG({ brand_id: brandId, name: '', selection: 'single', is_required: true, max_select: null, is_active: true, sort_order: (data?.groups.length ?? 0) + 1 })}><Plus size={18} /> Grup baru</button>} />
      <BrandTabs brands={brands} value={brandId} onChange={setBrandId} />
      {loading && !data ? <Skeleton className="h-64" /> : data && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.groups.length === 0 && <p className="sticker p-6 text-plum-soft">Belum ada grup varian untuk brand ini.</p>}
          {data.groups.map((grp) => (
            <section key={grp.id} className={cn('rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft', !grp.is_active && 'opacity-60')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black">{grp.name}</h2>
                  <p className="text-xs font-bold text-plum-soft">{grp.selection === 'single' ? 'Pilih satu' : `Pilih banyak${grp.max_select ? ` (maks ${grp.max_select})` : ''}`} · {grp.is_required ? 'wajib' : 'opsional'}{!grp.is_active && ' · nonaktif'}</p>
                </div>
                <div className="flex">
                  <button aria-label="Edit grup" onClick={() => setG(grp)} className="rounded-full p-2 hover:bg-lav-soft"><Pencil size={16} /></button>
                  <button aria-label="Hapus grup" onClick={() => setDel({ table: 'variant_groups', id: grp.id!, name: grp.name })} className="rounded-full p-2 text-red-500 hover:bg-red-50"><Trash2 size={16} /></button>
                </div>
              </div>
              <ul className="mt-3 divide-y divide-lav-soft">
                {data.opts.filter((x) => x.group_id === grp.id).map((x) => (
                  <li key={x.id} className={cn('flex items-center gap-2 py-2 text-sm', !x.is_active && 'opacity-50')}>
                    <span className="flex-1 font-bold">{x.label}{x.is_default && <span className="ml-1 rounded-full bg-lav-soft px-1.5 text-[10px]">default</span>}
                      {x.product_id && <span className="ml-1 rounded-full bg-butter px-1.5 text-[10px]">khusus {data.prods.find((p) => p.id === x.product_id)?.name}</span>}</span>
                    <span className="text-plum-soft">{x.price_delta ? `${x.price_delta > 0 ? '+' : '−'}${rupiah(Math.abs(x.price_delta))}` : 'gratis'}</span>
                    <input type="checkbox" aria-label="Aktif" className="accent-pink-deep" checked={x.is_active} onChange={() => toggleO(x, { is_active: !x.is_active })} />
                    <button aria-label="Edit pilihan" onClick={() => setO(x)} className="rounded-full p-1.5 hover:bg-lav-soft"><Pencil size={14} /></button>
                    <button aria-label="Hapus pilihan" onClick={() => setDel({ table: 'product_variants', id: x.id!, name: x.label })} className="rounded-full p-1.5 text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
              <button className={cn(btn.ghost, 'mt-2 text-sm')} onClick={() => setO({ group_id: grp.id!, product_id: null, label: '', price_delta: 0, is_default: false, is_active: true, sort_order: data.opts.filter((x) => x.group_id === grp.id).length + 1 })}><Plus size={15} /> Tambah pilihan</button>
            </section>
          ))}
        </div>
      )}

      <Modal open={!!g} onClose={() => setG(null)} title={g?.id ? 'Edit grup' : 'Grup baru'}>
        {g && (
          <div className="space-y-3">
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Nama grup</span><input className={input} placeholder="Ukuran / Gula / Es / Topping" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Jenis pilihan</span>
              <select className={input} value={g.selection} onChange={(e) => setG({ ...g, selection: e.target.value as G['selection'] })}><option value="single">Pilih satu</option><option value="multi">Pilih banyak</option></select></label>
            {g.selection === 'multi' && <label className="block"><span className="mb-1 block text-sm font-extrabold">Maks. pilihan (kosong = bebas)</span><input type="number" min={1} className={input} value={g.max_select ?? ''} onChange={(e) => setG({ ...g, max_select: e.target.value ? +e.target.value : null })} /></label>}
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Urutan</span><input type="number" className={input} value={g.sort_order} onChange={(e) => setG({ ...g, sort_order: +e.target.value })} /></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={g.is_required} onChange={(e) => setG({ ...g, is_required: e.target.checked })} /> Wajib dipilih</label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={g.is_active} onChange={(e) => setG({ ...g, is_active: e.target.checked })} /> Aktif</label>
            <div className="flex justify-end gap-2"><button className={btn.soft} onClick={() => setG(null)}>Batal</button><button className={btn.primary} onClick={saveG}>Simpan</button></div>
          </div>
        )}
      </Modal>
      <Modal open={!!o} onClose={() => setO(null)} title={o?.id ? 'Edit pilihan' : 'Pilihan baru'}>
        {o && data && (
          <div className="space-y-3">
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Label</span><input className={input} placeholder="Large / Less Sugar / Boba" value={o.label} onChange={(e) => setO({ ...o, label: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Tambahan harga (Rp, boleh negatif)</span><input type="number" className={input} value={o.price_delta} onChange={(e) => setO({ ...o, price_delta: +e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Berlaku untuk</span>
              <select className={input} value={o.product_id ?? ''} onChange={(e) => setO({ ...o, product_id: e.target.value || null })}>
                <option value="">Semua produk brand ini</option>
                {data.prods.map((p) => <option key={p.id} value={p.id}>Hanya {p.name}</option>)}
              </select></label>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Urutan</span><input type="number" className={input} value={o.sort_order} onChange={(e) => setO({ ...o, sort_order: +e.target.value })} /></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={o.is_default} onChange={(e) => setO({ ...o, is_default: e.target.checked })} /> Terpilih otomatis (default)</label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={o.is_active} onChange={(e) => setO({ ...o, is_active: e.target.checked })} /> Aktif</label>
            <div className="flex justify-end gap-2"><button className={btn.soft} onClick={() => setO(null)}>Batal</button><button className={btn.primary} onClick={saveO}>Simpan</button></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} danger title={`Hapus “${del?.name}”?`} confirmLabel="Hapus"
        text={del?.table === 'variant_groups' ? 'Semua pilihan di grup ini ikut terhapus. Item di keranjang pelanggan yang memakai pilihan ini harus dipilih ulang.' : 'Item keranjang yang memakai pilihan ini harus dipilih ulang.'}
        onClose={() => setDel(null)} onConfirm={async () => {
          const r = await sb.from(del!.table).delete().eq('id', del!.id);
          if (r.error) toast(errMsg(r.error), 'error'); else { toast('Dihapus'); reload(); }
          setDel(null);
        }} />
    </div>
  );
}
