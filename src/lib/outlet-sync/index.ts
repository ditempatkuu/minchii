import 'server-only';
import { supabaseService } from '@/lib/supabase/admin';

/**
 * Sinkronisasi status buka/tutup outlet dari situs sumber (mis. jasdormoulii.shop).
 * Bentuk respons yang dipakai situs sumber:
 *   GET {base}/api/public/outlets?slug={shop}&brand={brand}&limit=N
 *   -> { ok, total, openTotal, stores: [{ code, name, address, is_open }] }
 * Aturan aman:
 *  - Gagal ambil / daftar tidak lengkap  -> TIDAK ada yang diubah.
 *  - Outlet tutup  -> queue_paused = true (pesanan dijeda); buka lagi -> queue_paused = false.
 *  - is_active (diatur admin) tidak pernah disentuh oleh sinkronisasi.
 */
export type SyncSource = { brandSlug: string; base: string; shop: string; brandParam: string };

/** Atur lewat env OUTLET_SYNC_SOURCES (JSON array) bila ingin menambah brand lain (Tomoro, Mixue, dst). */
export function syncSources(): SyncSource[] {
  const raw = process.env.OUTLET_SYNC_SOURCES;
  if (raw) {
    try { return JSON.parse(raw) as SyncSource[]; } catch { /* pakai bawaan */ }
  }
  return [{ brandSlug: 'chagee', base: 'https://jasdormoulii.shop', shop: 'mouliishop', brandParam: 'chagee' }];
}

type Store = { code?: string; name: string; address?: string; is_open?: boolean };
const norm = (s: string) => s.toLowerCase().replace(/chagee/g, '').replace(/[^a-z0-9]/g, '');

export type SyncResult = { brand: string; ok: boolean; message?: string; total?: number; closed?: number; updated?: number; created?: number; unmatched?: string[] };

async function fetchStores(src: SyncSource): Promise<{ stores: Store[]; total: number }> {
  const url = `${src.base}/api/public/outlets?slug=${encodeURIComponent(src.shop)}&brand=${encodeURIComponent(src.brandParam)}&limit=500`;
  const res = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Sumber membalas HTTP ${res.status}`);
  const j = (await res.json()) as { ok?: boolean; total?: number; stores?: Store[] };
  if (!j.ok || !Array.isArray(j.stores)) throw new Error('Format respons sumber tidak dikenali');
  return { stores: j.stores, total: j.total ?? j.stores.length };
}

export async function syncSource(src: SyncSource): Promise<SyncResult> {
  const db = supabaseService();
  let data;
  try { data = await fetchStores(src); } catch (e) { return { brand: src.brandSlug, ok: false, message: (e as Error).message }; }
  // daftar terpotong (mis. dibatasi 15/halaman) -> jangan ubah apa pun
  if (data.stores.length < data.total) {
    return { brand: src.brandSlug, ok: false, message: `Daftar tidak lengkap (${data.stores.length} dari ${data.total}); tidak ada yang diubah` };
  }
  const { data: brand } = await db.from('brands').select('id').eq('slug', src.brandSlug).maybeSingle();
  if (!brand) return { brand: src.brandSlug, ok: false, message: 'Brand tidak ditemukan di MINCHII' };

  const { data: existing } = await db.from('outlets')
    .select('id,name,source,source_ref,queue_paused').eq('brand_id', brand.id);
  const rows = existing ?? [];
  const byRef = new Map(rows.filter((r) => r.source === 'jasdor' && r.source_ref).map((r) => [r.source_ref as string, r]));
  const byName = new Map(rows.map((r) => [norm(r.name as string), r]));

  const now = new Date().toISOString();
  let updated = 0, created = 0, closed = 0;
  const unmatched: string[] = [];
  for (const s of data.stores) {
    const open = s.is_open !== false;
    if (!open) closed++;
    const ref = s.code || norm(s.name);
    const hit = byRef.get(ref) ?? byName.get(norm(s.name));
    if (hit) {
      const patch: Record<string, unknown> = { queue_paused: !open, source_synced_at: now };
      if (hit.source !== 'jasdor') { patch.source = 'jasdor'; patch.source_ref = ref; } // tandai agar cocok otomatis berikutnya
      const { error } = await db.from('outlets').update(patch).eq('id', hit.id);
      if (!error) updated++;
    } else {
      const { error } = await db.from('outlets').insert({
        brand_id: brand.id, name: s.name, address: s.address ?? null, city: '', province: '',
        is_active: true, queue_paused: !open, source: 'jasdor', source_ref: ref, source_synced_at: now,
      });
      if (error) unmatched.push(s.name); else created++;
    }
  }
  return { brand: src.brandSlug, ok: true, total: data.stores.length, closed, updated, created, unmatched };
}

export async function syncAllOutlets(): Promise<SyncResult[]> {
  const out: SyncResult[] = [];
  for (const s of syncSources()) out.push(await syncSource(s));
  return out;
}
