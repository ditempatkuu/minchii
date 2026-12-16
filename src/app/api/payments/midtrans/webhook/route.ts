import { NextResponse } from 'next/server';
import { supabaseService } from '@/lib/supabase/admin';
import { getTransactionStatus, verifySignature } from '@/lib/payments/midtrans';
import { dispatchPendingWhatsApp } from '@/lib/notify/whatsapp';

export const dynamic = 'force-dynamic';

/**
 * Notification URL Midtrans → https://minchii.my.id/api/payments/midtrans/webhook
 * 1) verifikasi signature_key, 2) cek ulang status ke API Midtrans, 3) terapkan ke database (idempoten).
 */
export async function POST(req: Request) {
  let n: Record<string, string>;
  try { n = await req.json(); } catch { return NextResponse.json({ error: 'Body tidak valid' }, { status: 400 }); }
  if (!verifySignature(n)) return NextResponse.json({ error: 'Signature tidak valid' }, { status: 401 });

  let status = { transaction_status: n.transaction_status, fraud_status: n.fraud_status, payment_type: n.payment_type, gross_amount: n.gross_amount };
  if (process.env.MIDTRANS_VERIFY_STATUS !== 'false') {
    try {
      const s = await getTransactionStatus(n.order_id);
      status = { transaction_status: s.transaction_status, fraud_status: s.fraud_status ?? '', payment_type: s.payment_type ?? '', gross_amount: s.gross_amount };
    } catch {
      return NextResponse.json({ error: 'Gagal verifikasi status ke Midtrans, akan dicoba ulang' }, { status: 503 });
    }
  }

  const { data, error } = await supabaseService().rpc('gateway_apply', {
    p_gateway_order_id: n.order_id, p_transaction_status: status.transaction_status, p_fraud_status: status.fraud_status || null,
    p_payment_type: status.payment_type || null, p_gross_amount: Number(status.gross_amount), p_payload: n,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  dispatchPendingWhatsApp().catch(() => {});
  return NextResponse.json({ ok: true, ...(data as object) });
}
