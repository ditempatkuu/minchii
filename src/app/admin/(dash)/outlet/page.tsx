'use client';
import { useEffect, useState } from 'react';
import { Bike, Coffee, MapPin, Pencil, Plus, Store, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DAY_NAMES, cn, errMsg, rupiah } from '@/lib/format';
import type { DayHours, OutletRow, Product } from '@/lib/types';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, selCls, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { ConfirmDialog, EmptyState, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

type Draft = Partial<OutletRow> & { brand_id: string; name: string; province: string; city: string; address: string };
interface Ship { id?: string; outlet_id: string; city: string; district: string | null; fee: number; eta_minutes: number | null; is_active: boolean }
interface OP { product_id: string; price: number | null; is_available: boolean }

function HoursEditor({ value, onChange }: { value: Record<string, DayHours>; onChange: (v: Record<string, DayHours>) => void }) {
  return (
    <div className="space-y-1">
      {Object.keys(DAY_NAMES).map((d) => {
        const h = value[d] ?? { open: '08:00', close: '21:00', closed: false };
        const up = (p: Partial<DayHours>) => onChange({ ...value, [d]: { ...h, ...p } });
        return (
          <div key={d} className="flex items-center gap-2 text-xs">
            <span className="w-14 font-bold">{DAY_NAMES[d]}</span>
            <input type="time" aria-label={`Buka ${DAY_NAMES[d]}`} disabled={h.closed} className={cn(input, 'px-2 py-1')} value={h.open} onChange={(e) => up({ open: e.target.value })} />
            <input type="time" aria-label={`Tutup ${DAY_NAMES[d]}`} disabled={h.closed} className={cn(input, 'px-2 py-1')} value={h.close} onChange={(e) => up({ close: e.target.value })} />
            <label className="flex items-center gap-1 font-bold"><input type="checkbox" className="accent-pink-deep" checked={h.closed} onChange={(e) => up({ closed: e.target.checked })} /> Libur</label>
          </div>
        );
      })}
    </div>
  );
}

export default function OutletPage() { return <RequireRole min="admin"><Outlets /></RequireRole>; }

function Outlets() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { brands } = useBrandsOutlets();
  const [brand, setBrand] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(30);
  useEffect(() => setLimit(30), [q, brand]);
  const [d, setD] = useState<Draft | null>(null);
  const [del, setDel] = useState<OutletRow | null>(null);
  const [areas, setAreas] = useState<{ o: OutletRow; rows: Ship[] } | null>(null);
  const [menu, setMenu] = useState<{ o: OutletRow; products: Product[]; op: Record<string, OP> } | null>(null);

  const { data, loading, reload } = useLive(async () => {
    // Supabase membatasi 1.000 baris per permintaan, jadi diambil per halaman.
    const rows: OutletRow[] = [];
    for (let from = 0; ; from += 1000) {
      let qy = sb.from('outlets').select('*').order('province').order('city').order('name').order('id').range(from, from + 999);
      if (brand) qy = qy.eq('brand_id', brand);
      const part = (await must(qy)) as OutletRow[];
      rows.push(...part); if (part.length < 1000) break;
    }
    const ids = new Set(rows.map((r) => r.id)); const n: Record<string, number> = {};
    for (let from = 0; ; from += 1000) {
      const part = (await must(sb.from('shipping_fees').select('outlet_id').order('id').range(from, from + 999))) as { outlet_id: string }[];
      part.forEach((s) => { if (ids.has(s.outlet_id)) n[s.outlet_id] = (n[s.outlet_id] ?? 0) + 1; }); if (part.length < 1000) break;
    }
    return { rows, n };
  }, ['outlets'], [brand]);
  const list = (data?.rows ?? []).filter((o) => !q || [o.name, o.city, o.province, o.district ?? '', o.address].some((v) => v.toLowerCase().includes(q.toLowerCase())));
  const bName = (id: string) => brands.find((b) => b.id === id)?.name ?? '';

  const save = async () => {
    if (!d) return;
    if (!d.brand_id) return toast('Pilih brand', 'error');
    if (d.name.trim().length < 2 || d.province.trim().length < 2 || d.city.trim().length < 2 || d.address.trim().length < 5) return toast('Nama, provinsi, kota, dan alamat wajib diisi', 'error');
    const lat = d.latitude == null || String(d.latitude) === '' ? null : Number(d.latitude), lng = d.longitude == null || String(d.longitude) === '' ? null : Number(d.longitude);
    if ((lat != null && (lat < -11 || lat > 7)) || (lng != null && (lng < 94 || lng > 142))) return toast('Koordinat di luar wilayah Indonesia', 'error');
    const row = {
      brand_id: d.brand_id, name: d.name.trim(), province: d.province.trim(), city: d.city.trim(), district: d.district?.trim() || null, address: d.address.trim(),
      latitude: lat, longitude: lng, maps_url: d.maps_url?.trim() || null, phone: d.phone?.trim() || null, info: d.info?.trim() || null,
      operating_hours: d.operating_hours ?? {}, is_active: d.is_active ?? true, accepts_pickup: d.accepts_pickup ?? true, accepts_delivery: d.accepts_delivery ?? false,
      queue_paused: d.queue_paused ?? false, base_wait_minutes: d.base_wait_minutes ?? 10, avg_minutes_per_order: d.avg_minutes_per_order ?? 5, sort_order: d.sort_order ?? 0,
    };
    const r = d.id ? await sb.from('outlets').update(row).eq('id', d.id) : await sb.from('outlets').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast(d.id ? 'Outlet diperbarui' : 'Outlet ditambahkan'); setD(null); reload();
  };
  const toggle = async (o: OutletRow, patch: Partial<OutletRow>) => { const r = await sb.from('outlets').update(patch).eq('id', o.id); if (r.error) toast(errMsg(r.error), 'error'); else reload(); };

  const openAreas = async (o: OutletRow) => setAreas({ o, rows: (await must(sb.from('shipping_fees').select('*').eq('outlet_id', o.id).order('city'))) as Ship[] });
  const saveArea = async (s: Ship) => {
    if (!s.city.trim()) return toast('Kota wajib diisi', 'error');
    const row = { outlet_id: s.outlet_id, city: s.city.trim(), district: s.district?.trim() || null, fee: Math.max(0, Math.round(s.fee || 0)), eta_minutes: s.eta_minutes || null, is_active: s.is_active };
    const r = s.id ? await sb.from('shipping_fees').update(row).eq('id', s.id) : await sb.from('shipping_fees').insert(row);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast('Area pengiriman disimpan'); if (areas) openAreas(areas.o); reload();
  };
  const delArea = async (s: Ship) => { await sb.from('shipping_fees').delete().eq('id', s.id!); if (areas) openAreas(areas.o); reload(); };

  const openMenu = async (o: OutletRow) => {
    const [products, ops] = await Promise.all([
      must(sb.from('products').select('*').eq('brand_id', o.brand_id).order('sort_order').order('name')),
      must(sb.from('outlet_products').select('product_id,price,is_available').eq('outlet_id', o.id)),
    ]);
    setMenu({ o, products: products as Product[], op: Object.fromEntries((ops as OP[]).map((x) => [x.product_id, x])) });
  };
  const saveOP = async (o: OutletRow, p: Product, price: string, avail: boolean) => {
    const priceVal = price.trim() === '' ? null : Math.round(Number(price));
    if (priceVal != null && !(priceVal >= 0)) return toast('Harga tidak valid', 'error');
    const r = priceVal == null && avail
      ? await sb.from('outlet_products').delete().eq('outlet_id', o.id).eq('product_id', p.id)
      : await sb.from('outlet_products').upsert({ outlet_id: o.id, product_id: p.id, price: priceVal, is_available: avail });
    if (r.error) return toast(errMsg(r.error), 'error');
    toast(`${p.name}: disimpan`); openMenu(o);
  };

  return (
    <div>
      <PageHead title="Outlet Management" desc="Outlet tidak dibuat otomatis — isi dari data resmi brand. Harga & menu bisa berbeda per outlet."
        action={<button className={btn.primary} onClick={() => setD({ brand_id: brand || brands[0]?.id || '', name: '', province: '', city: '', address: '', is_active: true, accepts_pickup: true, accepts_delivery: false, operating_hours: {} })}><Plus size={18} /> Outlet baru</button>} />
      <div className="sticker mb-4 flex flex-wrap gap-2 p-3">
        <BrandSelect brands={brands} value={brand} onChange={setBrand} />
        <input className={cn(selCls, 'min-w-[220px] flex-1')} placeholder="Cari nama / kota / kecamatan" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading && !data ? <Skeleton className="h-60" /> : !list.length ? <EmptyState title="Belum ada outlet" text="Tambahkan outlet pertama dengan tombol Outlet baru." /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.slice(0, limit).map((o) => (
            <article key={o.id} className={cn('sticker flex flex-col p-4', !o.is_active && 'opacity-60')}>
              <p className="text-xs font-extrabold uppercase text-plum-soft">{bName(o.brand_id)}</p>
              <h2 className="font-display text-lg font-extrabold leading-tight">{o.name}</h2>
              <p className="text-sm">{[o.district, o.city, o.province].filter(Boolean).join(', ')}</p>
              <p className="flex gap-1 text-xs text-plum-soft"><MapPin size={13} className="mt-0.5 shrink-0" /> {o.address}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <button className={cn('chip-ink px-2 py-0.5', !o.is_active && 'bg-red-50')} onClick={() => toggle(o, { is_active: !o.is_active })}>{o.is_active ? 'Aktif' : 'Nonaktif'}</button>
                <button className={cn('chip-ink inline-flex items-center gap-1 px-2 py-0.5', !o.accepts_pickup && 'opacity-50')} onClick={() => toggle(o, { accepts_pickup: !o.accepts_pickup })}><Store size={11} /> Pickup</button>
                <button className={cn('chip-ink inline-flex items-center gap-1 px-2 py-0.5', !o.accepts_delivery && 'opacity-50')} onClick={() => toggle(o, { accepts_delivery: !o.accepts_delivery })}><Bike size={11} /> Delivery ({data?.n[o.id] ?? 0} area)</button>
                <button className={cn('chip-ink px-2 py-0.5', o.queue_paused && 'bg-butter')} onClick={() => toggle(o, { queue_paused: !o.queue_paused })}>{o.queue_paused ? 'Antrean dijeda' : 'Antrean jalan'}</button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                <button className={cn(btn.ghost, 'text-sm')} onClick={() => setD({ ...o })}><Pencil size={14} /> Edit</button>
                <button className={cn(btn.ghost, 'text-sm')} onClick={() => openAreas(o)}><Bike size={14} /> Area & ongkir</button>
                <button className={cn(btn.ghost, 'text-sm')} onClick={() => openMenu(o)}><Coffee size={14} /> Menu & harga</button>
                <button className={cn(btn.ghost, 'ml-auto text-sm text-red-600')} aria-label="Hapus outlet" onClick={() => setDel(o)}><Trash2 size={14} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
      {list.length > limit && (
        <div className="mt-6 flex flex-col items-center gap-2">
          <p className="text-sm font-bold text-plum-soft">Menampilkan {limit} dari {list.length} outlet</p>
          <button type="button" className={btn.soft} onClick={() => setLimit((x) => x + 60)}>Tampilkan lebih banyak</button>
        </div>
      )}

      <Modal open={!!d} onClose={() => setD(null)} wide title={d?.id ? 'Edit outlet' : 'Outlet baru'}>
        {d && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-extrabold">Brand<div className="mt-1"><BrandSelect brands={brands} value={d.brand_id} onChange={(v) => setD({ ...d, brand_id: v })} all={null} /></div></label>
            <label className="text-sm font-extrabold">Nama outlet<input className={cn(input, 'mt-1')} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Nama cabang sesuai brand" /></label>
            <label className="text-sm font-extrabold">Provinsi<input className={cn(input, 'mt-1')} value={d.province} onChange={(e) => setD({ ...d, province: e.target.value })} /></label>
            <label className="text-sm font-extrabold">Kota / kabupaten<input className={cn(input, 'mt-1')} value={d.city} onChange={(e) => setD({ ...d, city: e.target.value })} /></label>
            <label className="text-sm font-extrabold">Kecamatan<input className={cn(input, 'mt-1')} value={d.district ?? ''} onChange={(e) => setD({ ...d, district: e.target.value })} /></label>
            <label className="text-sm font-extrabold">Telepon outlet<input className={cn(input, 'mt-1')} value={d.phone ?? ''} onChange={(e) => setD({ ...d, phone: e.target.value })} /></label>
            <label className="text-sm font-extrabold sm:col-span-2">Alamat lengkap<textarea className={cn(input, 'mt-1')} rows={2} value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} /></label>
            <label className="text-sm font-extrabold">Latitude (opsional)<input className={cn(input, 'mt-1')} inputMode="decimal" value={d.latitude ?? ''} onChange={(e) => setD({ ...d, latitude: e.target.value as unknown as number })} placeholder="-6.37" /></label>
            <label className="text-sm font-extrabold">Longitude (opsional)<input className={cn(input, 'mt-1')} inputMode="decimal" value={d.longitude ?? ''} onChange={(e) => setD({ ...d, longitude: e.target.value as unknown as number })} placeholder="106.83" /></label>
            <label className="text-sm font-extrabold sm:col-span-2">Link Google Maps<input className={cn(input, 'mt-1')} value={d.maps_url ?? ''} onChange={(e) => setD({ ...d, maps_url: e.target.value })} /></label>
            <label className="text-sm font-extrabold sm:col-span-2">Info tambahan (tampil ke customer)<input className={cn(input, 'mt-1')} value={d.info ?? ''} onChange={(e) => setD({ ...d, info: e.target.value })} placeholder="Mis. di lantai 1 dekat pintu utara" /></label>
            <div className="sm:col-span-2"><p className="mb-1 text-sm font-extrabold">Jam operasional (kosongkan semua = ikut jam toko)</p><HoursEditor value={d.operating_hours ?? {}} onChange={(v) => setD({ ...d, operating_hours: v })} /></div>
            <label className="text-sm font-extrabold">Estimasi dasar (mnt)<input type="number" min={0} className={cn(input, 'mt-1')} value={d.base_wait_minutes ?? 10} onChange={(e) => setD({ ...d, base_wait_minutes: +e.target.value })} /></label>
            <label className="text-sm font-extrabold">Per pesanan (mnt)<input type="number" min={0} className={cn(input, 'mt-1')} value={d.avg_minutes_per_order ?? 5} onChange={(e) => setD({ ...d, avg_minutes_per_order: +e.target.value })} /></label>
            <div className="flex flex-wrap gap-4 sm:col-span-2">
              {([['is_active', 'Aktif'], ['accepts_pickup', 'Melayani pickup'], ['accepts_delivery', 'Melayani delivery'], ['queue_paused', 'Jeda antrean']] as const).map(([k, l]) => (
                <label key={k} className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={!!d[k]} onChange={(e) => setD({ ...d, [k]: e.target.checked })} /> {l}</label>
              ))}
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!areas} onClose={() => setAreas(null)} wide title={areas ? `Area pengiriman — ${areas.o.name}` : ''}>
        {areas && (
          <div className="space-y-2">
            <p className="text-sm text-plum-soft">Delivery hanya bisa dipilih untuk kota/kecamatan yang terdaftar di sini. Kecamatan kosong = seluruh kota.</p>
            {[...areas.rows, { outlet_id: areas.o.id, city: '', district: null, fee: 0, eta_minutes: null, is_active: true } as Ship].map((s, i) => (
              <AreaRow key={s.id ?? 'new' + i} s={s} onSave={saveArea} onDelete={s.id ? () => delArea(s) : undefined} />
            ))}
          </div>
        )}
      </Modal>

      <Modal open={!!menu} onClose={() => setMenu(null)} wide title={menu ? `Menu & harga — ${menu.o.name}` : ''}>
        {menu && (
          <div className="space-y-2">
            <p className="text-sm text-plum-soft">Kosongkan harga = ikut harga utama produk. Batas harga referensi (mis. Tomoro) tetap berlaku.</p>
            {menu.products.length === 0 && <p className="font-bold">Brand ini belum punya produk. Tambahkan di menu Produk.</p>}
            {menu.products.map((p) => <OPRow key={p.id} p={p} op={menu.op[p.id]} onSave={(price, avail) => saveOP(menu.o, p, price, avail)} />)}
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!del} danger title="Hapus outlet?" confirmLabel="Hapus" text="Outlet yang sudah punya pesanan tidak bisa dihapus (nonaktifkan saja). Area & harga khusus outlet ikut terhapus."
        onClose={() => setDel(null)} onConfirm={async () => { const r = await sb.from('outlets').delete().eq('id', del!.id); if (r.error) toast('Tidak bisa dihapus: ' + errMsg(r.error), 'error'); else { toast('Outlet dihapus'); reload(); } setDel(null); }} />
    </div>
  );
}

function AreaRow({ s, onSave, onDelete }: { s: Ship; onSave: (s: Ship) => void; onDelete?: () => void }) {
  const [v, setV] = useState(s);
  return (
    <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-plum/30 bg-white p-2 sm:grid-cols-[1.3fr_1.2fr_.8fr_.7fr_auto_auto]">
      <input aria-label="Kota tujuan" className={cn(input, 'py-2 text-sm')} placeholder="Kota tujuan" value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} />
      <input aria-label="Kecamatan" className={cn(input, 'py-2 text-sm')} placeholder="Kecamatan (opsional)" value={v.district ?? ''} onChange={(e) => setV({ ...v, district: e.target.value || null })} />
      <input aria-label="Ongkir" type="number" min={0} className={cn(input, 'py-2 text-sm')} placeholder="Ongkir" value={v.fee} onChange={(e) => setV({ ...v, fee: +e.target.value })} />
      <input aria-label="Estimasi menit" type="number" min={1} className={cn(input, 'py-2 text-sm')} placeholder="Menit" value={v.eta_minutes ?? ''} onChange={(e) => setV({ ...v, eta_minutes: e.target.value ? +e.target.value : null })} />
      <button className="chip-ink px-3 text-sm" onClick={() => onSave(v)}>{s.id ? 'Simpan' : 'Tambah'}</button>
      {onDelete ? <button aria-label="Hapus area" className="text-red-600" onClick={onDelete}><Trash2 size={16} /></button> : <span />}
      {s.id && <p className="col-span-full text-xs text-plum-soft">Saat ini: {s.city}{s.district ? ` / ${s.district}` : ''} · {rupiah(s.fee)}</p>}
    </div>
  );
}

function OPRow({ p, op, onSave }: { p: Product; op?: OP; onSave: (price: string, avail: boolean) => void }) {
  const [price, setPrice] = useState(op?.price != null ? String(op.price) : '');
  const [avail, setAvail] = useState(op?.is_available ?? true);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-plum/30 bg-white p-2 text-sm">
      <span className="min-w-[140px] flex-1 font-bold">{p.name}{!p.is_active && ' (nonaktif)'}<span className="block text-xs font-normal text-plum-soft">Harga utama {rupiah(p.price)}{p.reference_price != null ? ` · ref ${rupiah(p.reference_price)}` : ''}</span></span>
      <input aria-label={`Harga outlet ${p.name}`} type="number" min={0} className={cn(input, 'w-32 py-2 text-sm')} placeholder="ikut utama" value={price} onChange={(e) => setPrice(e.target.value)} />
      <label className="flex items-center gap-1 text-xs font-bold"><input type="checkbox" className="accent-pink-deep" checked={avail} onChange={(e) => setAvail(e.target.checked)} /> Tersedia</label>
      <button className="chip-ink px-3 py-1.5 text-xs" onClick={() => onSave(price, avail)}>Simpan</button>
    </div>
  );
}
