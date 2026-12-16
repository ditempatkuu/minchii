'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { channelName, supabaseBrowser } from '@/lib/supabase/client';
import { errMsg } from '@/lib/format';

/** Jalankan loader dan ulangi saat tabel terkait berubah (Supabase Realtime). */
export function useLive<T>(loader: () => Promise<T>, tables: string[], deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const ref = useRef(loader);
  ref.current = loader;

  const reload = useCallback(async () => {
    try { setData(await ref.current()); setError(null); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { setLoading(true); reload(); }, [reload, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!tables.length) return;
    const sb = supabaseBrowser();
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = () => { clearTimeout(t); t = setTimeout(reload, 400); };
    let ch = sb.channel(channelName('admin-' + tables.join('-')));
    tables.forEach((table) => { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, on); });
    ch.subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [reload, tables.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  return { data, error, loading, reload, setData };
}

/** Lempar error Supabase agar bisa ditangkap try/catch. */
export async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}
