import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './env';

/** Detik halaman publik disimpan siap-saji sebelum dihitung ulang dari database. */
export const PUBLIC_REVALIDATE = 30;

/**
 * Supabase client untuk data publik (menu, brand, outlet) TANPA cookie login.
 * Karena tidak membaca cookie, halaman bisa disimpan siap-saji (ISR) dan dibuka jauh lebih cepat.
 * Jangan dipakai untuk data milik pengguna/admin.
 */
const make = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: PUBLIC_REVALIDATE } }) },
});
let client: ReturnType<typeof make> | null = null;
export function supabasePublic() {
  if (!client) client = make();
  return client;
}
