'use client';
import { useCallback, useEffect, useState } from 'react';

export type LatLng = [number, number];
const KEY = 'minchii_loc';

/** Jarak garis lurus (km), rumus haversine. Bukan jarak tempuh. */
export const km = (a: LatLng, b: LatLng) => {
  const R = 6371, dLat = ((b[0] - a[0]) * Math.PI) / 180, dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
export const kmLabel = (d: number) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);

/** Tautan rute Google Maps. Tanpa "origin", Google Maps memakai lokasi pengguna sendiri. */
export function mapsRouteUrl(o: { latitude: number | null; longitude: number | null; name: string; address: string; city?: string }) {
  const dest = o.latitude != null && o.longitude != null ? `${o.latitude},${o.longitude}` : [o.name, o.address, o.city].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

/**
 * Lokasi pengguna dari browser (Geolocation API). Hanya diminta saat tombol ditekan,
 * disimpan di sessionStorage perangkat ini, dan TIDAK dikirim ke server MINCHII.
 */
export function useUserLocation() {
  const [me, setMe] = useState<LatLng | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try { const v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (Array.isArray(v) && v.length === 2) setMe([Number(v[0]), Number(v[1])]); } catch { /* abaikan */ }
  }, []);

  const request = useCallback((onDone?: () => void) => {
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setError('Browser ini tidak mendukung lokasi.'); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const v: LatLng = [p.coords.latitude, p.coords.longitude];
        setMe(v); setBusy(false);
        try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* abaikan */ }
        onDone?.();
      },
      (e) => { setBusy(false); setError(e.code === 1 ? 'Izin lokasi ditolak. Aktifkan izin lokasi di browser, atau pilih kota secara manual.' : 'Lokasi tidak bisa dibaca. Coba lagi atau pilih kota secara manual.'); },
      { timeout: 10000, maximumAge: 60000, enableHighAccuracy: false },
    );
  }, []);

  const clear = useCallback(() => { setMe(null); try { sessionStorage.removeItem(KEY); } catch { /* abaikan */ } }, []);
  return { me, busy, error, request, clear };
}
