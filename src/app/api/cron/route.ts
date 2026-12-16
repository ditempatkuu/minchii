import { NextResponse } from 'next/server';
import { supabaseService } from '@/lib/supabase/admin';
import { dispatchPendingWhatsApp } from '@/lib/notify/whatsapp';
import { syncAllOutlets } from '@/lib/outlet-sync';

export const dynamic = 'force-dynamic';

/** Vercel Cron: tandai tagihan kedaluwarsa + kirim WhatsApp tertunda. Butuh header Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });
  }
  const { data: expired } = await supabaseService().rpc('expire_stale_payments');
  const wa = await dispatchPendingWhatsApp(50).catch((e) => ({ error: (e as Error).message }));
  const outlets = await syncAllOutlets().catch((e) => ({ error: (e as Error).message }));
  return NextResponse.json({ expired, wa, outlets });
}
