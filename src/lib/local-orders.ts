'use client';
/**
 * Menyimpan daftar nomor order yang pernah dibuat di perangkat ini (bukan data pesanan).
 * Data pesanan tetap diambil dari database; ini hanya “bookmark” untuk Riwayat Pesanan.
 */
export interface LocalOrderRef { code: string; last4: string; created_at: string; total?: number }
const KEY = 'minchii_orders_v1';

export function getLocalOrders(): LocalOrderRef[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export function saveLocalOrder(ref: LocalOrderRef) {
  try {
    const list = getLocalOrders().filter((o) => o.code !== ref.code);
    list.unshift(ref);
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
  } catch { /* storage penuh/diblokir */ }
}
export function removeLocalOrder(code: string) {
  try { localStorage.setItem(KEY, JSON.stringify(getLocalOrders().filter((o) => o.code !== code))); } catch {}
}
export function findLast4(code: string): string | null {
  return getLocalOrders().find((o) => o.code === code.toUpperCase())?.last4 ?? null;
}
