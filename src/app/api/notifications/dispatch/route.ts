import { NextResponse } from 'next/server';
import { dispatchPendingWhatsApp } from '@/lib/notify/whatsapp';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Kirim notifikasi WhatsApp yang tertunda. Dipanggil admin (tombol) atau cron dengan CRON_SECRET. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  let allowed = Boolean(secret && auth === `Bearer ${secret}`);
  if (!allowed) {
    const sb = await supabaseServer();
    const { data } = await sb.rpc('is_admin', { p_min: 'staff' });
    allowed = data === true;
  }
  if (!allowed) return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });
  try { return NextResponse.json(await dispatchPendingWhatsApp(50)); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
