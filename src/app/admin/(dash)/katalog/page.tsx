'use client';
import { useEffect, useState } from 'react';
import { Camera, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, rupiah } from '@/lib/format';
import type { Category, Product } from '@/lib/types';
import { PageHead, RequireRole, useAdmin } from '@/components/admin/AdminShell';
import { BrandTabs, useBrands } from '@/components/admin/BrandTabs';
import { ImageUpload, uploadImage } from '@/components/admin/ImageUpload';
import { must, useLive } from '@/components/admin/hooks';
import { ProductImage } from '@/components/DrinkArt';
import { ConfirmDialog, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

type Draft = Partial<Product> & { name: string; price: number };
const roundPromo = (n: number) => Math.max(0, Math.round(n / 500) * 500);
const empty = (brand_id: string): Draft => ({ brand_id, name: '', price: 0, description: '', category_id: null, image_url: null, is_active: true, is_popular: false, is_sample: false, art_color: '#C8A27A', excluded_group_ids: [], sort_order: 0, reference_price: null });

export default function CatalogPage() {
  return <RequireRole min="admin"><Catalog /></RequireRole>;
}

function Catalog() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { can } = useAdmin();
  const brands = useBrands();
  const [brandId, setBrandId] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [del, setDel] = useState<Product | null>(null);
  const [newCat, setNewCat] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [popOnly, setPopOnly] = useState(false);
  const [disc, setDisc] = useState('');
  const [bulkCat, setBulkCat] = useState('');
  const [bulkPct, setBulkPct] = useState('');
  const [bulkAsk, setBulkAsk] = useState<'' | 'apply' | 'end'>('');
  useEffect(() => { if (!brandId && brands[0]) setBrandId(brands[0].id); }, [brands, brandId]);
  useEffect(() => { setSearch(''); setCatFilter(''); setPopOnly(false); }, [brandId]);
  const brand = brands.find((b) => b.id === brandId);

  const { data, loading, reload } = useLive(async () => {
    if (!brandId) return null;
    const [products, cats, groups] = await Promise.all([
      must(sb.from('products').select('*').eq('brand_id', brandId).order('sort_order').order('name')),
      must(sb.from('product_categories').select('*').eq('brand_id', brandId).order('sort_order')),
      must(sb.from('variant_groups').select('id,name').eq('brand_id', brandId).order('sort_order')),
    ]);
    return { products: products as Product[], cats: cats as Category[], groups: groups as { id: string; name: string }[] };
  }, ['products'], [brandId]);

  const save = async () => {
    if (!draft) return;
    if (draft.name.trim().length < 2) { toast('Nama produk minimal 2 karakter', 'error'); return; }
    if (!Number.isFinite(draft.price) || draft.price < 0) { toast('Harga tidak valid', 'error'); return; }
    setBusy(true);
    const row = {
      brand_id: brandId, name: draft.name.trim(), description: draft.description?.trim() || null, category_id: draft.category_id || null,
      image_url: draft.image_url || null, price: Math.round(draft.price), is_active: !!draft.is_active, is_popular: !!draft.is_popular,
      is_sample: !!draft.is_sample, art_color: draft.art_color || '#C8A27A', excluded_group_ids: draft.excluded_group_ids ?? [], sort_order: draft.sort_order ?? 0,
      ...(can('owner') ? { reference_price: draft.reference_price ?? null } : {}),
    };
    const res = draft.id ? await sb.from('products').update(row).eq('id', draft.id) : await sb.from('products').insert(row);
    setBusy(false);
    if (res.error) { toast(errMsg(res.error), 'error'); return; }
    toast(draft.id ? 'Produk diperbarui' : 'Produk ditambahkan'); setDraft(null); reload();
  };

  const quick = async (p: Product, patch: Partial<Product>) => {
    const { error } = await sb.from('products').update(patch).eq('id', p.id);
    if (error) toast(errMsg(error), 'error'); else reload();
  };

  // Revisi cepat dari daftar: ganti nama & foto tanpa membuka form
  const [photoBusy, setPhotoBusy] = useState('');
  const rename = async (p: Product, raw: string) => {
    const name = raw.trim().replace(/\s+/g, ' ');
    if (name === p.name) return;
    if (name.length < 2) { toast('Nama menu minimal 2 karakter', 'error'); reload(); return; }
    const { error } = await sb.from('products').update({ name: name.slice(0, 80) }).eq('id', p.id);
    if (error) toast(errMsg(error), 'error'); else toast('Nama menu diperbarui');
    reload();
  };
  const changePhoto = async (p: Product, f: File) => {
    setPhotoBusy(p.id);
    try {
      const url = await uploadImage(f, 'products');
      const { error } = await sb.from('products').update({ image_url: url }).eq('id', p.id);
      if (error) throw new Error(errMsg(error));
      toast('Foto menu diperbarui'); reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal mengunggah', 'error'); }
    setPhotoBusy('');
  };

  // Promo massal: hitung dari harga asli (reference_price, atau harga jual saat ini bila belum ada), dibulatkan ke Rp500.
  const bulkPromo = async (mode: 'apply' | 'end') => {
    if (!data) return;
    const pct = +bulkPct;
    if (mode === 'apply' && !(pct > 0 && pct < 100)) { toast('Isi diskon 1–99%', 'error'); return; }
    const list = data.products.filter((p) => !bulkCat || p.category_id === bulkCat);
    if (!list.length) { toast('Tidak ada produk di kategori ini', 'info'); return; }
    if (bulkAsk !== mode) { setBulkAsk(mode); return; }
    setBulkAsk(''); setBusy(true);
    let fail = 0;
    for (const p of list) {
      const base = p.reference_price ?? p.price;
      const patch = mode === 'apply' ? { reference_price: base, price: roundPromo(base * (1 - pct / 100)) } : { price: base, reference_price: null };
      const { error } = await sb.from('products').update(patch).eq('id', p.id);
      if (error) fail++;
    }
    setBusy(false); reload();
    if (fail) toast(`${fail} produk gagal diperbarui (cek batas harga brand)`, 'error');
    else toast(mode === 'apply' ? `Promo ${pct}% diterapkan ke ${list.length} produk` : `Promo diakhiri untuk ${list.length} produk`);
  };

  const shown = (data?.products ?? []).filter((p) => (!catFilter || p.category_id === catFilter) && (!popOnly || p.is_popular) && (!search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase())));

  const addCat = async () => {
    if (!newCat.trim()) return;
    const { error } = await sb.from('product_categories').insert({ brand_id: brandId, name: newCat.trim(), sort_order: (data?.cats.length ?? 0) + 1 });
    if (error) toast(errMsg(error), 'error'); else { setNewCat(''); reload(); toast('Kategori ditambahkan'); }
  };
  const renameCat = async (c: Category, raw: string) => {
    const name = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (name === c.name) return;
    if (!name) { toast('Nama kategori wajib diisi', 'error'); reload(); return; }
    const { error } = await sb.from('product_categories').update({ name }).eq('id', c.id);
    if (error) toast(errMsg(error), 'error'); else toast('Kategori diperbarui');
    reload();
  };
  const delCat = async (c: Category) => {
    const { error } = await sb.from('product_categories').delete().eq('id', c.id);
    if (error) toast(errMsg(error), 'error'); else { reload(); toast('Kategori dihapus (produk jadi tanpa kategori)', 'info'); }
  };

  return (
    <div>
      <PageHead title="Manajemen katalog" desc="Klik foto untuk menggantinya, klik nama untuk merevisinya, atur harga & promo, aktifkan/nonaktifkan produk per brand."
        action={brandId && <button className={btn.primary} onClick={() => setDraft(empty(brandId))}><Plus size={18} /> Produk baru</button>} />
      <BrandTabs brands={brands} value={brandId} onChange={setBrandId} />

      {loading && !data ? <Skeleton className="h-72" /> : data && (
        <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="overflow-hidden sticker">
            <div className="space-y-2 border-b border-lav-soft p-3">
              <input className={cn(input, 'py-2')} placeholder={`Cari menu ${brand?.name ?? ''}…`} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Cari menu" />
              <div className="flex flex-wrap gap-1.5">
                {[{ id: '', name: 'Semua' }, ...data.cats].map((c) => (
                  <button key={c.id} onClick={() => setCatFilter(c.id)} aria-pressed={catFilter === c.id}
                    className={cn('rounded-full px-3 py-1 text-xs font-extrabold ring-1 ring-lav-soft', catFilter === c.id ? 'bg-pink-deep text-white' : 'bg-white text-plum hover:bg-lav-soft')}>
                    {c.name}{c.id && <span className="ml-1 opacity-70">{data.products.filter((p) => p.category_id === c.id).length}</span>}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPopOnly((v) => !v)} aria-pressed={popOnly}
                  className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ring-1 ring-lav-soft', popOnly ? 'bg-butter text-plum' : 'bg-white text-plum hover:bg-lav-soft')}>
                  <Star size={13} fill={popOnly ? 'currentColor' : 'none'} /> Produk populer ({data.products.filter((p) => p.is_popular).length})
                </button>
                <p className="text-xs text-plum-soft">{shown.length} dari {data.products.length} menu · klik bintang di tiap menu untuk menandai populer (tampil di beranda)</p>
              </div>
            </div>
            <ul className="divide-y divide-lav-soft">
              {shown.length === 0 && <li className="p-6 text-center text-plum-soft">{data.products.length === 0 ? 'Belum ada produk. Klik "Produk baru" untuk menambah.' : 'Tidak ada menu yang cocok.'}</li>}
              {shown.map((p) => (
                <li key={p.id} className={cn('flex items-center gap-3 p-3', !p.is_active && 'opacity-60')}>
                  <label className="group relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-2xl" title="Ganti foto">
                    <ProductImage src={p.image_url} color={p.art_color} alt={p.name} />
                    <span className="absolute inset-0 flex items-center justify-center bg-plum/50 text-white opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">{photoBusy === p.id ? <span className="text-[10px] font-black">…</span> : <Camera size={18} />}</span>
                    <input type="file" accept="image/*" className="sr-only" aria-label={`Ganti foto ${p.name}`} disabled={photoBusy === p.id}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) changePhoto(p, f); e.target.value = ''; }} />
                  </label>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <input key={p.id + p.name} defaultValue={p.name} maxLength={80} aria-label={`Nama menu ${p.name}`}
                        className="w-full min-w-0 truncate rounded-lg border border-transparent bg-transparent px-1 py-0.5 font-extrabold outline-none hover:border-lav focus:border-lav-deep focus:bg-white focus:ring-2 focus:ring-lav/40"
                        onBlur={(e) => rename(p, e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { (e.target as HTMLInputElement).value = p.name; (e.target as HTMLInputElement).blur(); } }} />
                      {p.is_sample && <span className="shrink-0 rounded-full bg-butter px-1.5 text-[10px] font-black">contoh</span>}
                    </div>
                    <p className="text-xs text-plum-soft">{data.cats.find((c) => c.id === p.category_id)?.name ?? 'Tanpa kategori'} · {rupiah(p.price)}{p.reference_price != null && ` (ref ${rupiah(p.reference_price)})`}</p>
                  </div>
                  <button aria-label="Tandai populer" title="Populer" onClick={() => quick(p, { is_popular: !p.is_popular })} className={cn('rounded-full p-2', p.is_popular ? 'text-amber-500' : 'text-plum-faint hover:text-plum')}><Star size={18} fill={p.is_popular ? 'currentColor' : 'none'} /></button>
                  <label className="flex items-center gap-1 text-xs font-bold">
                    <input type="checkbox" className="accent-pink-deep" checked={p.is_active} onChange={() => quick(p, { is_active: !p.is_active })} /> Aktif
                  </label>
                  <button aria-label="Edit" onClick={() => setDraft({ ...p })} className="rounded-full p-2 hover:bg-lav-soft"><Pencil size={16} /></button>
                  <button aria-label="Hapus" onClick={() => setDel(p)} className="rounded-full p-2 text-red-500 hover:bg-red-50"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
          {can('owner') && (
            <div className="h-fit rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft">
              <h2 className="mb-1 font-black">Promo massal</h2>
              <p className="mb-2 text-xs text-plum-soft">Terapkan diskon ke semua produk (atau satu kategori) sekaligus.</p>
              <select className={cn(input, 'mb-2 py-2')} value={bulkCat} onChange={(e) => { setBulkCat(e.target.value); setBulkAsk(''); }}>
                <option value="">Semua kategori</option>
                {data.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="number" min={1} max={99} className={cn(input, 'mb-2 py-2')} placeholder="Diskon (%)" value={bulkPct} onChange={(e) => { setBulkPct(e.target.value); setBulkAsk(''); }} />
              <div className="flex gap-2">
                <button className={btn.primary} disabled={busy} onClick={() => bulkPromo('apply')}>{bulkAsk === 'apply' ? 'Yakin? Klik lagi' : 'Terapkan promo'}</button>
                <button className={btn.soft} disabled={busy} onClick={() => bulkPromo('end')}>{bulkAsk === 'end' ? 'Yakin? Klik lagi' : 'Akhiri promo'}</button>
              </div>
            </div>
          )}
          <aside className="h-fit rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft">
            <h2 className="mb-1 font-black">Kategori {brand?.name}</h2>
            <p className="mb-2 text-xs text-plum-soft">Klik nama untuk merevisi. Menghapus kategori tidak menghapus produknya.</p>
            <ul className="space-y-1">
              {data.cats.map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-xl px-2 py-1 hover:bg-lav-soft">
                  <input key={c.id + c.name} defaultValue={c.name} maxLength={40} aria-label={`Nama kategori ${c.name}`}
                    className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 font-bold outline-none hover:border-lav focus:border-lav-deep focus:bg-white"
                    onBlur={(e) => renameCat(c, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { (e.target as HTMLInputElement).value = c.name; (e.target as HTMLInputElement).blur(); } }} />
                  <span className="mr-2 text-xs text-plum-soft">{data.products.filter((p) => p.category_id === c.id).length}</span>
                  <button aria-label={`Hapus kategori ${c.name}`} onClick={() => delCat(c)} className="text-plum-faint hover:text-red-600"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <input className={cn(input, 'py-2')} placeholder="Kategori baru" value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCat()} />
              <button className={btn.soft} onClick={addCat}><Plus size={16} /></button>
            </div>
          </aside>
          </div>
        </div>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit produk' : 'Produk baru'} wide>
        {draft && data && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="mb-1 block text-sm font-extrabold">Nama produk</span><input className={input} value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="sm:col-span-2"><span className="mb-1 block text-sm font-extrabold">Deskripsi</span><textarea className={input} rows={2} value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Kategori</span>
              <select className={input} value={draft.category_id ?? ''} onChange={(e) => setDraft({ ...draft, category_id: e.target.value || null })}>
                <option value="">Tanpa kategori</option>
                {data.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label><span className="mb-1 block text-sm font-extrabold">Harga (Rp)</span><input type="number" min={0} className={input} value={draft.price} onChange={(e) => setDraft({ ...draft, price: +e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Harga asli / referensi</span><span className="mb-1 block text-xs text-plum-soft">Jika lebih besar dari harga jual, tampil dicoret di website sebagai harga sebelum promo.</span>
              <input type="number" min={0} className={input} disabled={!can('owner')} value={draft.reference_price ?? ''} onChange={(e) => setDraft({ ...draft, reference_price: e.target.value === '' ? null : +e.target.value })} />
              <span className="text-xs text-plum-soft">{brand?.price_cap_enabled ? 'Harga jual tidak boleh melebihi nilai ini.' : 'Batas harga tidak aktif untuk brand ini.'} {!can('owner') && 'Hanya owner yang dapat mengubah.'}</span>
            </label>
            <div className="rounded-2xl bg-butter/40 p-3 sm:col-span-2">
              <span className="mb-1 block text-sm font-extrabold">Promo cepat</span>
              <div className="flex flex-wrap items-end gap-2">
                <label className="w-28"><span className="text-xs font-bold">Diskon (%)</span><input type="number" min={1} max={99} className={input} value={disc} onChange={(e) => setDisc(e.target.value)} /></label>
                <button type="button" className={btn.soft} disabled={!can('owner') || !(+disc > 0 && +disc < 100)}
                  onClick={() => { const base = draft.reference_price ?? draft.price; setDraft({ ...draft, reference_price: base, price: roundPromo(base * (1 - +disc / 100)) }); }}>Hitung harga promo</button>
                <button type="button" className={btn.soft} disabled={!can('owner') || draft.reference_price == null}
                  onClick={() => setDraft({ ...draft, price: draft.reference_price ?? draft.price, reference_price: null })}>Akhiri promo</button>
              </div>
              <p className="mt-1 text-xs text-plum-soft">Harga promo dihitung dari harga asli dan dibulatkan ke Rp500. Periksa hasilnya, lalu klik Simpan. {!can('owner') && 'Hanya owner yang dapat mengubah harga asli/promo.'}</p>
            </div>
            <label><span className="mb-1 block text-sm font-extrabold">Urutan</span><input type="number" className={input} value={draft.sort_order ?? 0} onChange={(e) => setDraft({ ...draft, sort_order: +e.target.value })} /></label>
            <div className="sm:col-span-2"><ImageUpload value={draft.image_url ?? null} onChange={(url) => setDraft({ ...draft, image_url: url })} folder="products" label="Foto produk" /></div>
            <label><span className="mb-1 block text-sm font-extrabold">Warna ilustrasi (jika tanpa foto)</span><input type="color" className="h-11 w-full rounded-2xl" value={draft.art_color ?? '#C8A27A'} onChange={(e) => setDraft({ ...draft, art_color: e.target.value.toUpperCase() })} /></label>
            <div>
              <span className="mb-1 block text-sm font-extrabold">Grup varian yang dipakai</span>
              {data.groups.map((g) => (
                <label key={g.id} className="mr-3 inline-flex items-center gap-1 text-sm font-bold">
                  <input type="checkbox" className="accent-pink-deep" checked={!(draft.excluded_group_ids ?? []).includes(g.id)}
                    onChange={(e) => setDraft({ ...draft, excluded_group_ids: e.target.checked ? (draft.excluded_group_ids ?? []).filter((x) => x !== g.id) : [...(draft.excluded_group_ids ?? []), g.id] })} /> {g.name}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 sm:col-span-2">
              {(['is_active', 'is_popular', 'is_sample'] as const).map((k) => (
                <label key={k} className="inline-flex items-center gap-2 font-bold">
                  <input type="checkbox" className="accent-pink-deep" checked={!!draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.checked })} />
                  {k === 'is_active' ? 'Aktif' : k === 'is_popular' ? 'Tandai populer' : 'Data contoh (tampilkan label “contoh”)'}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button className={btn.soft} onClick={() => setDraft(null)}>Batal</button>
              <button className={btn.primary} onClick={save} disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} title="Hapus produk?" danger confirmLabel="Hapus" text={`“${del?.name}” akan dihapus permanen. Riwayat pesanan tetap tersimpan. Tip: nonaktifkan saja jika hanya sementara.`}
        onClose={() => setDel(null)} onConfirm={async () => {
          const { error } = await sb.from('products').delete().eq('id', del!.id);
          if (error) toast(errMsg(error), 'error'); else { toast('Produk dihapus'); reload(); }
          setDel(null);
        }} />
    </div>
  );
}
