'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { fmtDateTime } from '@/lib/format';
import { Modal } from '../ui';

interface Log { id: number; actor_name: string | null; action: string; created_at: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null }
const SKIP = new Set(['updated_at', 'created_at', 'updated_by', 'created_by', 'id', 'brand_id', 'outlet_id']);

/** Riwayat perubahan sebuah baris (dari admin_activity_logs). Data sensitif hanya terbaca oleh admin berizin. */
export function ActivityHistory({ table, recordId, title, onClose }: { table: string; recordId: string | null; title: string; onClose: () => void }) {
  const [logs, setLogs] = useState<Log[] | null>(null);
  useEffect(() => {
    if (!recordId) return;
    setLogs(null);
    supabaseBrowser().from('admin_activity_logs').select('id,actor_name,action,created_at,old_data,new_data').eq('table_name', table).eq('record_id', recordId).order('created_at', { ascending: false })
      .then(({ data }) => setLogs((data as Log[]) ?? []));
  }, [table, recordId]);
  const diff = (l: Log) => {
    if (l.action === 'insert') return Object.entries(l.new_data ?? {}).filter(([k, v]) => !SKIP.has(k) && v != null && v !== '').map(([k, v]) => `${k}: ${String(v)}`);
    if (l.action === 'delete') return ['(dihapus)'];
    return Object.keys(l.new_data ?? {}).filter((k) => !SKIP.has(k) && JSON.stringify(l.old_data?.[k]) !== JSON.stringify(l.new_data?.[k]))
      .map((k) => `${k}: ${String(l.old_data?.[k] ?? '—')} → ${String(l.new_data?.[k] ?? '—')}`);
  };
  return (
    <Modal open={!!recordId} onClose={onClose} wide title={`Riwayat — ${title}`}>
      {!logs ? <p>Memuat…</p> : logs.length === 0 ? <p className="text-plum-soft">Belum ada riwayat.</p> : (
        <ol className="space-y-2 text-sm">
          {logs.map((l) => (
            <li key={l.id} className="rounded-2xl border-2 border-plum/30 bg-white p-3">
              <p className="font-bold">{l.action === 'insert' ? 'Dibuat' : l.action === 'update' ? 'Diubah' : 'Dihapus'} · {l.actor_name ?? 'admin'} · {fmtDateTime(l.created_at)}</p>
              <ul className="mt-1 text-xs">{diff(l).map((x, i) => <li key={i} className="break-all">• {x}</li>)}</ul>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
