'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { errMsg } from '@/lib/format';
import { useToast } from '@/components/Toast';

/** Admin mengetik nomor antrean dari aplikasi outlet (mis. Kopken) setelah memesan di sana. Kosongkan untuk menghapus. */
export function AppQueueInput({ queueId, value, disabled, onSaved }: { queueId: string; value: string | null | undefined; disabled?: boolean; onSaved?: () => void }) {
  const sb = supabaseBrowser();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = async (raw: string) => {
    const v = raw.trim().replace(/\s+/g, ' ');
    if (v === (value ?? '')) return;
    setBusy(true);
    const { error } = await sb.rpc('admin_set_app_queue_number', { p_queue_id: queueId, p_number: v });
    setBusy(false);
    if (error) toast(errMsg(error), 'error'); else { toast(v ? 'Nomor antrean aplikasi disimpan' : 'Nomor antrean aplikasi dihapus'); }
    onSaved?.();
  };
  return (
    <label className="block text-left text-[10px] font-black uppercase text-plum-soft">
      No. antrean aplikasi
      <input key={`${queueId}:${value ?? ''}`} defaultValue={value ?? ''} maxLength={20} disabled={disabled || busy} placeholder="mis. A-045"
        aria-label="Nomor antrean aplikasi outlet"
        className="mt-0.5 w-full rounded-xl border-2 border-plum/50 bg-white px-2 py-1 text-sm font-bold normal-case tracking-normal text-plum outline-none focus:border-plum"
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { (e.target as HTMLInputElement).value = value ?? ''; (e.target as HTMLInputElement).blur(); } }} />
    </label>
  );
}
