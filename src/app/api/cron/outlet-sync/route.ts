import { NextResponse } from 'next/server';
import { syncAllOutlets } from '@/lib/outlet-sync';

export const dynamic = 'force-dynamic';

/** Sinkron status buka/tutup outlet. Header: Authorization: Bearer CRON_SECRET. Panggil tiap 5–15 menit. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });
  }
  return NextResponse.json({ results: await syncAllOutlets() });
}
