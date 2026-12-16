import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Midtrans Snap. Sandbox/production diatur lewat MIDTRANS_IS_PRODUCTION.
 * Status "lunas" HANYA ditetapkan dari webhook server-to-server yang signature-nya valid
 * (dan dicek ulang ke API status Midtrans) — bukan dari redirect halaman sukses.
 */
const isProd = process.env.MIDTRANS_IS_PRODUCTION === 'true';
const SNAP_BASE = process.env.MIDTRANS_SNAP_BASE || (isProd ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');
const API_BASE = process.env.MIDTRANS_API_BASE || (isProd ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');

function serverKey() {
  const k = process.env.MIDTRANS_SERVER_KEY;
  if (!k) throw new Error('MIDTRANS_SERVER_KEY belum diisi');
  return k;
}
const authHeader = () => 'Basic ' + Buffer.from(serverKey() + ':').toString('base64');

export const midtransConfigured = () => Boolean(process.env.MIDTRANS_SERVER_KEY);

export interface SnapItem { id: string; name: string; price: number; quantity: number }

export async function createSnapTransaction(input: {
  orderId: string; amount: number; customerName: string; phone: string; items: SnapItem[]; expiryMinutes: number; finishUrl: string;
}): Promise<{ token: string; redirect_url: string }> {
  const sum = input.items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (sum !== input.amount) throw new Error(`Rincian item (${sum}) tidak sama dengan total (${input.amount})`);
  const res = await fetch(`${SNAP_BASE}/snap/v1/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: authHeader() },
    body: JSON.stringify({
      transaction_details: { order_id: input.orderId, gross_amount: input.amount },
      customer_details: { first_name: input.customerName.slice(0, 50), phone: input.phone },
      item_details: input.items.map((i) => ({ ...i, name: i.name.slice(0, 50) })),
      expiry: { unit: 'minute', duration: input.expiryMinutes },
      callbacks: { finish: input.finishUrl },
    }),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) throw new Error(data.error_messages?.join(', ') || `Midtrans error ${res.status}`);
  return { token: data.token, redirect_url: data.redirect_url };
}

/** signature_key = SHA512(order_id + status_code + gross_amount + ServerKey) */
export function verifySignature(n: { order_id?: string; status_code?: string; gross_amount?: string; signature_key?: string }): boolean {
  if (!n.order_id || !n.status_code || !n.gross_amount || !n.signature_key) return false;
  const expected = createHash('sha512').update(n.order_id + n.status_code + n.gross_amount + serverKey()).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(n.signature_key));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Cek ulang status transaksi langsung ke Midtrans (server-to-server). */
export async function getTransactionStatus(orderId: string) {
  const res = await fetch(`${API_BASE}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: authHeader() }, cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Status Midtrans ${res.status}`);
  return res.json() as Promise<{ order_id: string; transaction_status: string; fraud_status?: string; payment_type?: string; gross_amount: string; status_code: string }>;
}
