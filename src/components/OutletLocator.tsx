'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bike, Clock, LocateFixed, MapPin, Search, Store, Users } from 'lucide-react';
import { cn, minutesLabel } from '@/lib/format';
import type { Outlet } from '@/lib/types';
import { EmptyState, input } from './ui';
import { useToast } from './Toast';
import { km, kmLabel, mapsRouteUrl, useUserLocation } from '@/lib/geo';

const uniq = (xs: (string | null)[]) => Array.from(new Set(xs.filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, 'id'));

/** Satu outlet dalam bentuk baris ringkas (urutan kolom tetap) dari halaman brand. */
export type OutletRowLite = [
  id: string, name: string, province: string, city: string, district: string | null, address: string,
  latitude: number | null, longitude: number | null, open_now: boolean | null,
  pickup: 0 | 1, delivery: 0 | 1, paused: 0 | 1, deliveryCities: string[], active_count: number, estimate_minutes: number,
];
type LiteOutlet = Pick<Outlet, 'id' | 'name' | 'province' | 'city' | 'district' | 'address' | 'latitude' | 'longitude' | 'open_now'
  | 'accepts_pickup' | 'accepts_delivery' | 'queue_paused' | 'active_count' | 'estimate_minutes'> & { delivery_cities: string[] };

/** Pencarian outlet: provinsi, kota/kabupaten, kecamatan, nama, dan lokasi (opsional). */
export function OutletLocator({ rows, brandName }: { rows: OutletRowLite[]; brandName: string }) {
  const outlets = useMemo<LiteOutlet[]>(() => rows.map((r) => ({
    id: r[0], name: r[1], province: r[2], city: r[3], district: r[4], address: r[5], latitude: r[6], longitude: r[7], open_now: r[8],
    accepts_pickup: !!r[9], accepts_delivery: !!r[10], queue_paused: !!r[11], delivery_cities: r[12], active_count: r[13], estimate_minutes: r[14],
  })), [rows]);
  // ?produk=… dibaca di HP (bukan di server) supaya halaman brand bisa disimpan siap-saji.
  const [productId, setProductId] = useState<string | null>(null);
  useEffect(() => { setProductId(new URLSearchParams(window.location.search).get('produk')); }, []);
  const toast = useToast();
  const [prov, setProv] = useState('');
  const [city, setCity] = useState('');
  const [dist, setDist] = useState('');
  const [q, setQ] = useState('');
  const { me, busy, error, request } = useUserLocation();
  const [onlyDelivery, setOnlyDelivery] = useState(false);
  const [limit, setLimit] = useState(24);

  const provinces = uniq(outlets.map((o) => o.province));
  const cities = uniq(outlets.filter((o) => !prov || o.province === prov).map((o) => o.city));
  const districts = uniq(outlets.filter((o) => (!prov || o.province === prov) && (!city || o.city === city)).map((o) => o.district));

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const xs = outlets.filter((o) => (!prov || o.province === prov) && (!city || o.city === city) && (!dist || o.district === dist)
      && (!onlyDelivery || o.accepts_delivery)
      && (!s || [o.name, o.address, o.city, o.district ?? ''].some((v) => v.toLowerCase().includes(s))));
    return xs.map((o) => ({ o, d: me && o.latitude != null && o.longitude != null ? km(me, [Number(o.latitude), Number(o.longitude)]) : null }))
      .sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  }, [outlets, prov, city, dist, q, me, onlyDelivery]);
  useEffect(() => setLimit(24), [prov, city, dist, q, me, onlyDelivery]);

  const locate = () => request(() => toast('Diurutkan dari yang terdekat'));
  const sel = 'rounded-2xl border-2 border-plum bg-cream px-3 py-2.5 text-sm font-bold outline-none focus:ring-4 focus:ring-lav';

  return (
    <div>
      <div className="sticker mb-5 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.4fr_auto]">
        <select aria-label="Provinsi" className={sel} value={prov} onChange={(e) => { setProv(e.target.value); setCity(''); setDist(''); }}>
          <option value="">Semua provinsi</option>{provinces.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Kota/Kabupaten" className={sel} value={city} onChange={(e) => { setCity(e.target.value); setDist(''); }}>
          <option value="">Semua kota/kabupaten</option>{cities.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Kecamatan" className={sel} value={dist} onChange={(e) => setDist(e.target.value)}>
          <option value="">Semua kecamatan</option>{districts.map((p) => <option key={p}>{p}</option>)}
        </select>
        <label className="relative">
          <span className="sr-only">Cari nama outlet</span>
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-plum-soft" />
          <input className={cn(input, 'border-plum py-2.5 pl-9 text-sm')} placeholder="Nama outlet / jalan" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button onClick={locate} className="chip-ink inline-flex items-center justify-center gap-1 px-3 py-2 text-sm"><LocateFixed size={16} /> {busy ? 'Mencari…' : me ? 'Perbarui lokasi' : 'Terdekat'}</button>
        <label className="flex items-center gap-2 text-sm font-bold sm:col-span-2 lg:col-span-5">
          <input type="checkbox" className="accent-pink-deep" checked={onlyDelivery} onChange={(e) => setOnlyDelivery(e.target.checked)} /> Hanya outlet yang melayani delivery
        </label>
      </div>

      {error && <p role="alert" className="mb-3 rounded-2xl border-2 border-plum bg-butter px-4 py-2 text-sm font-bold">{error}</p>}
      <p className="mb-3 text-sm font-bold text-plum-soft">{list.length > limit ? `Menampilkan ${limit} dari ` : ''}{list.length} outlet {brandName}{me ? ' · diurutkan dari lokasimu' : ''}</p>
      {list.length === 0 ? (
        <EmptyState title={outlets.length ? 'Outlet tidak ditemukan' : 'Belum ada outlet'} text={outlets.length ? 'Coba ubah filter kota atau kecamatan.' : 'Admin belum menambahkan outlet untuk brand ini.'} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.slice(0, limit).map(({ o, d }) => (
            <article key={o.id} className="sticker flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold leading-tight">{o.name}</h2>
                  <p className="text-sm text-plum-soft">{[o.district, o.city, o.province].filter(Boolean).join(', ')}</p>
                </div>
                {o.open_now === null ? null : <span className={cn('shrink-0 rounded-full border-2 border-plum px-2 py-0.5 text-xs font-black', o.open_now ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700')}>{o.open_now ? 'Buka' : 'Tutup'}</span>}
              </div>
              <p className="mt-2 flex gap-1.5 text-sm"><MapPin size={16} className="mt-0.5 shrink-0" />{o.address}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
                {o.accepts_pickup && <span className="chip-ink inline-flex items-center gap-1 px-2 py-1"><Store size={12} /> Pickup</span>}
                {o.accepts_delivery && <span className="chip-ink inline-flex items-center gap-1 bg-pink-soft px-2 py-1"><Bike size={12} /> Delivery{o.delivery_cities.length ? ` · ${uniq(o.delivery_cities).join(', ')}` : ''}</span>}
                <span className="chip-ink inline-flex items-center gap-1 bg-lav-soft px-2 py-1"><Users size={12} /> Antrean {o.active_count}</span>
                <span className="chip-ink inline-flex items-center gap-1 bg-lav-soft px-2 py-1"><Clock size={12} /> {minutesLabel(o.estimate_minutes)}</span>
                {d != null && <span className="chip-ink px-2 py-1">{kmLabel(d)}</span>}
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <a className="text-sm font-bold underline" target="_blank" rel="noopener noreferrer" href={mapsRouteUrl(o)}>Rute di Google Maps</a>
                {o.queue_paused ? <span className="rounded-full border-2 border-plum bg-butter px-3 py-1.5 text-sm font-black">Antrean dijeda</span> : (
                  <Link href={productId ? `/menu/${productId}?outlet=${o.id}` : `/outlet/${o.id}`} className="rounded-full border-[2.5px] border-plum bg-pink px-5 py-2 font-extrabold shadow-pop">Pilih outlet →</Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {list.length > limit && (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={() => setLimit((n) => n + 48)} className="rounded-full border-[2.5px] border-plum bg-lav px-6 py-3 font-extrabold shadow-pop">
            Tampilkan lebih banyak ({list.length - limit} lagi)
          </button>
        </div>
      )}
    </div>
  );
}
