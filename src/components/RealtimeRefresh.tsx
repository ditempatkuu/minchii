'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { channelName, supabaseBrowser } from '@/lib/supabase/client';
import { hasSupabaseEnv } from '@/lib/supabase/env';

/**
 * Mendengarkan perubahan tabel lewat Supabase Realtime lalu me-refresh data server
 * (harga, katalog, status toko, antrean langsung tersinkron tanpa reload manual).
 */
export function RealtimeRefresh({ tables, channel }: { tables: string[]; channel: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!hasSupabaseEnv) return;
    const sb = supabaseBrowser();
    let t: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => router.refresh(), 400); };
    let ch = sb.channel(channelName(channel));
    tables.forEach((table) => { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, refresh); });
    ch.subscribe();
    const onFocus = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearTimeout(t); sb.removeChannel(ch); document.removeEventListener('visibilitychange', onFocus); };
  }, [router, channel, tables.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
