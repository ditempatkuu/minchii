import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from './env';

/**
 * Klien SERVICE ROLE — hanya untuk API route di server (webhook pembayaran, kirim WhatsApp).
 * Kunci ini TIDAK PERNAH dikirim ke browser (tanpa awalan NEXT_PUBLIC_).
 */
let client: SupabaseClient | null = null;
export function supabaseService(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY belum diisi di environment server');
  if (!client) client = createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
