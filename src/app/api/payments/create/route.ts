import { NextResponse } from 'next/server';
import { supabaseService } from '@/lib/supabase/admin';
import { createSnapTransaction, midtransConfigured, type SnapItem } from '@/lib/payments/midtrans';

export const dynamic = 'force-dynamic';

interface Ctx {
  order_id: string; order_code: string; amount: number; attempts: number; customer_name: string; customer_whatsapp: string;
  expiry_minutes: number; reuse_redirect_url: string | null;
  items: { name: string; price: number; quantity: number }[];
  fees: { service: number; extra: number; delivery: number; discount: number };
}

/** Membuat tagihan online (Midtrans Snap) untuk pesanan. Tidak pernah menandai lunas. */
export async function POST(req: Request) {
  if (!midtransConfigured()) return NextResponse.json({ error: 'Pembayaran online belum dikonfigurasi' }, { status: 503 });
  let body: { code?: string; last4?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body tidak valid' }, { status: 400 }); }
  const code = String(body.code ?? '').toUpperCase().trim();
  const last4 = String(body.last4 ?? '');
  if (!/^MC\d{6}-[A-Z0-9]{5}$/.test(code) || !/^\d{4}$/.test(last4)) return NextResponse.json({ error: 'Data pesanan tidak valid' }, { status: 400 });

  const sb = supabaseService();
  const { data, error } = await sb.rpc('gateway_payment_context', { p_code: code, p_wa_last4: last4 });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const ctx = data as Ctx;
  if (ctx.reuse_redirect_url) return NextResponse.json({ redirect_url: ctx.reuse_redirect_url, reused: true });

  const items: SnapItem[] = ctx.items.map((i, n) => ({ id: `ITEM${n + 1}`, name: i.name, price: i.price, quantity: i.quantity }));
  if (ctx.fees.service) items.push({ id: 'SERVICE', name: 'Biaya jasa', price: ctx.fees.service, quantity: 1 });
  if (ctx.fees.extra) items.push({ id: 'EXTRA', name: 'Biaya tambahan', price: ctx.fees.extra, quantity: 1 });
  if (ctx.fees.delivery) items.push({ id: 'DELIVERY', name: 'Ongkos kirim', price: ctx.fees.delivery, quantity: 1 });
  if (ctx.fees.discount) items.push({ id: 'DISCOUNT', name: 'Diskon', price: -ctx.fees.discount, quantity: 1 });

  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const gatewayOrderId = `${ctx.order_code}-P${ctx.attempts + 1}`;
  try {
    const snap = await createSnapTransaction({
      orderId: gatewayOrderId, amount: ctx.amount, customerName: ctx.customer_name, phone: ctx.customer_whatsapp, items,
      expiryMinutes: ctx.expiry_minutes, finishUrl: `${site}/pesanan/${ctx.order_code}?bayar=selesai`,
    });
    const expires = new Date(Date.now() + ctx.expiry_minutes * 60_000).toISOString();
    const att = await sb.rpc('gateway_attach', { p_order_id: ctx.order_id, p_gateway_order_id: gatewayOrderId, p_token: snap.token, p_redirect_url: snap.redirect_url, p_expires_at: expires });
    if (att.error) throw new Error(att.error.message);
    return NextResponse.json({ redirect_url: snap.redirect_url });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
