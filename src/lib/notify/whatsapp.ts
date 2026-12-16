import 'server-only';
import { supabaseService } from '../supabase/admin';

/**
 * Pengiriman notifikasi WhatsApp otomatis lewat provider pihak ketiga (default: Fonnte).
 * Aktif hanya jika WA_PROVIDER_TOKEN diisi DAN "Notifikasi WhatsApp" dinyalakan di Pengaturan.
 * Tanpa token, notifikasi tetap tampil di dashboard admin & halaman pesanan customer.
 */
export const waConfigured = () => Boolean(process.env.WA_PROVIDER_TOKEN);

async function sendFonnte(to: string, message: string) {
  const body = new URLSearchParams({ target: to, message, countryCode: '62' });
  const res = await fetch(process.env.WA_PROVIDER_URL || 'https://api.fonnte.com/send', {
    method: 'POST', headers: { Authorization: process.env.WA_PROVIDER_TOKEN! }, body, cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) throw new Error(data.reason || data.detail || `HTTP ${res.status}`);
}

export async function dispatchPendingWhatsApp(limit = 20) {
  if (!waConfigured()) return { sent: 0, failed: 0, skipped: 'WA_PROVIDER_TOKEN kosong' };
  const sb = supabaseService();
  const { data, error } = await sb.rpc('notifications_claim_wa', { p_limit: limit });
  if (error) throw new Error(error.message);
  let sent = 0, failed = 0;
  for (const n of (data ?? []) as { id: string; wa_to: string; title: string; body: string | null }[]) {
    try {
      await sendFonnte(n.wa_to, `*${n.title}*\n${n.body ?? ''}\n\n— MINCHII`);
      await sb.rpc('notifications_mark_wa', { p_id: n.id, p_ok: true, p_error: null });
      sent++;
    } catch (e) {
      await sb.rpc('notifications_mark_wa', { p_id: n.id, p_ok: false, p_error: (e as Error).message });
      failed++;
    }
  }
  return { sent, failed };
}
