'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './env';

let client: SupabaseClient | null = null;

/** Supabase client untuk komponen browser (memakai sesi cookie). */
export function supabaseBrowser(): SupabaseClient {
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}

/** Nama channel realtime unik per komponen (channel bernama sama tidak boleh di-subscribe dua kali). */
export const channelName = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
