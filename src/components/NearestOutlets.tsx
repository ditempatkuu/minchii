'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Bike, Clock, LocateFixed, MapPin, Navigation, Search, Store, X } from 'lucide-react';
import { cn, minutesLabel } from '@/lib/format';
import { kmLabel, km, mapsRouteUrl, useUserLocation } from '@/lib/geo';
import { EmptyState, input } from './ui';

export interface NearOutlet {
  id: string; name: string; address: string; city: string; province: string;
  latitude: number | null; longitude: number | null;
  brand: string; brandSlug: string; color: string;
  open_now: boolean | null; accepts_pickup: boolean; accepts_delivery: boolean; queue_paused: boolean;
  active_count: number; estimate_minutes: number;
}

/** Outlet terdekat lintas semua brand. Lokasi hanya diproses di browser pengguna. */
export function NearestOutlets({ outlets, brands }: { outlets: NearOutlet[]; brands: { slug: string; name: string; color: string }[] }) {
  const { me, busy, error, request, clear } = useUserLocation();
  const [brand, setBrand] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(12);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const xs = outlets.filter((o) => (!brand || o.brandSlug === brand) && !o.queue_paused
      && (!s || [o.name, o.address, o.city, o.province, o.brand].some((v) => v.toLowerCase().includes(s))));
    const withD = xs.map((o) => ({ o, d: me && o.latitude != null && o.longitude != null ? km(me, [o.latitude, o.longitude]) : null }));
    return withD.sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.o.name.localeCompare(b.o.name, 'id'));
  }, [outlets, brand, q, me]);
  const noCoord = rows.filter((r) => r.d == null).length;

  return (
    <div>
      <div className="sticker mb-5 space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { setLimit(12); request(); }} disabled={busy}
            className="inline-flex items-center gap-2 rounded-full border-[2.5px] border-plum bg-pink px-5 py-3 font-extrabold shadow-pop disabled:opacity-60">
            <LocateFixed size={18} /> {busy ? 'Mencari lokasimu…' : me ? 'Perbarui lokasiku' : 'Gunakan lokasiku'}
          </button>
          {me && <button type="button" onClick={clear} className="inline-flex items-center gap-1 rounded-full border-2 border-plum bg-cream px-3 py-2 text-sm font-bold"><X size={14} /> Hapus lokasi</button>}
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Cari outlet</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-plum-soft" />
            <input className={cn(input, 'border-plum py-2.5 pl-9 text-sm')} placeholder="Cari nama outlet, jalan, atau kota" value={q} onChange={(e) => { setQ(e.target.value); setLimit(12); }} />
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter brand">
          <button type="button" aria-pressed={!brand} onClick={() => { setBrand(''); setLimit(12); }} className={cn('chip-ink px-3 py-1 text-sm', !brand && 'bg-pink')}>Semua brand</button>
          {brands.map((b) => (
            <button key={b.slug} type="button" aria-pressed={brand === b.slug} onClick={() => { setBrand(b.slug); setLimit(12); }} className={cn('chip-ink px-3 py-1 text-sm', brand === b.slug && 'bg-pink')}>{b.name}</button>
          ))}
        </div>
        <p className="text-xs text-plum-soft">Lokasimu dibaca dari browser, hanya dipakai di perangkat ini untuk mengurutkan, dan tidak dikirim atau disimpan oleh MINCHII. Jarak adalah garis lurus (perkiraan), bukan jarak tempuh.</p>
      </div>

      {error && <p role="alert" className="mb-3 rounded-2xl border-2 border-plum bg-butter px-4 py-2 text-sm font-bold">{error}</p>}
      <p className="mb-3 text-sm font-bold text-plum-soft">
        {me ? 'Diurutkan dari yang terdekat · ' : 'Aktifkan lokasi untuk mengurutkan dari yang terdekat · '}{rows.length} outlet
        {me && noCoord > 0 ? ` · ${noCoord} outlet belum punya koordinat (ditaruh paling bawah)` : ''}
      </p>

      {rows.length === 0 ? (
        <EmptyState title="Outlet tidak ditemukan" text="Coba ubah kata kunci atau pilih Semua brand." />
      ) : (
        <ol className="grid gap-4 md:grid-cols-2">
          {rows.slice(0, limit).map(({ o, d }, i) => (
            <li key={o.id} className="sticker flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-plum px-2.5 py-0.5 text-xs font-black" style={{ background: `${o.color}66` }}>
                    {me && d != null && i < 3 && <span aria-label={`Terdekat nomor ${i + 1}`}>#{i + 1}</span>}{o.brand}
                  </span>
                  <h2 className="mt-1 font-display text-xl font-extrabold leading-tight">{o.name}</h2>
                  <p className="text-sm text-plum-soft">{[o.city, o.province].filter(Boolean).join(', ')}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {d != null && <span className="chip-ink bg-lav px-2.5 py-1 text-sm font-black">{kmLabel(d)}</span>}
                  {o.open_now !== null && <span className={cn('rounded-full border-2 border-plum px-2 py-0.5 text-xs font-black', o.open_now ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700')}>{o.open_now ? 'Buka' : 'Tutup'}</span>}
                </div>
              </div>
              <p className="mt-2 flex gap-1.5 text-sm"><MapPin size={16} className="mt-0.5 shrink-0" />{o.address}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
                {o.accepts_pickup && <span className="chip-ink inline-flex items-center gap-1 px-2 py-1"><Store size={12} /> Pickup</span>}
                {o.accepts_delivery && <span className="chip-ink inline-flex items-center gap-1 bg-pink-soft px-2 py-1"><Bike size={12} /> Delivery</span>}
                <span className="chip-ink inline-flex items-center gap-1 bg-lav-soft px-2 py-1"><Clock size={12} /> {minutesLabel(o.estimate_minutes)} · antrean {o.active_count}</span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <a className="inline-flex items-center gap-1 text-sm font-bold underline" target="_blank" rel="noopener noreferrer" href={mapsRouteUrl(o)}><Navigation size={14} /> Rute di Google Maps</a>
                <Link href={`/outlet/${o.id}`} className="rounded-full border-[2.5px] border-plum bg-pink px-5 py-2 font-extrabold shadow-pop">Pilih outlet →</Link>
              </div>
            </li>
          ))}
        </ol>
      )}
      {rows.length > limit && (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={() => setLimit((n) => n + 24)} className="rounded-full border-[2.5px] border-plum bg-lav px-6 py-3 font-extrabold shadow-pop">Tampilkan lebih banyak ({rows.length - limit} lagi)</button>
        </div>
      )}
    </div>
  );
}
