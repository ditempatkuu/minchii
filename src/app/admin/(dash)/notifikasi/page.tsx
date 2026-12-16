'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CheckCheck, Send } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime } from '@/lib/format';
import { PageHead } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { selCls } from '@/components/admin/BrandOutletFilter';
import { EmptyState, Skeleton, btn } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface N { id: string; audience: 'admin' | 'customer'; order_id: string | null; type: string; title: string; body: string | null; read_at: string | null;
  wa_status: 'skipped' | 'pending' | 'sent' | 'failed'; wa_to: string | null; wa_error: string | null; wa_attempts: number; created_at: string }
const WA: Record<N['wa_status'], string> = { skipped: 'bg-slate-100', pending: 'bg-butter', sent: 'bg-emerald-100 text-emerald-800', failed: 'bg-red-100 text-red-700' };

export default function NotificationsPage() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const [aud, setAud] = useState<'admin' | 'customer'>('admin');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, loading, reload } = useLive(async () => {
    let q = sb.from('notifications').select('*').eq('audience', aud).order('created_at', { ascending: false }).limit(200);
    if (unreadOnly && aud === 'admin') q = q.is('read_at', null);
    return (await must(q)) as N[];
  }, ['notifications'], [aud, unreadOnly]);

  const markAll = async () => {
    const { error } = await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('audience', 'admin').is('read_at', null);
    if (error) toast(errMsg(error), 'error'); else { toast('Semua ditandai dibaca'); reload(); }
  };
  const mark = async (n: N) => { await sb.from('notifications').update({ read_at: n.read_at ? null : new Date().toISOString() }).eq('id', n.id); reload(); };
  const resend = async (n: N) => {
    const { error } = await sb.from('notifications').update({ wa_status: 'pending', wa_attempts: 0, wa_error: null }).eq('id', n.id);
    if (error) toast(errMsg(error), 'error'); else { toast('Dijadwalkan kirim ulang'); reload(); }
  };
  const dispatch = async () => {
    const res = await fetch('/api/notifications/dispatch', { method: 'POST' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) toast(j.error ?? 'Gagal', 'error'); else toast(j.skipped ? `WhatsApp otomatis belum aktif: ${j.skipped}` : `Terkirim ${j.sent}, gagal ${j.failed}`, j.skipped ? 'info' : 'success');
    reload();
  };

  return (
    <div>
      <PageHead title="Notification Management" desc="Notifikasi realtime untuk admin & customer, plus status kirim WhatsApp."
        action={<div className="flex gap-2"><button className={btn.soft} onClick={markAll}><CheckCheck size={16} /> Tandai semua dibaca</button><button className={btn.primary} onClick={dispatch}><Send size={16} /> Kirim WA tertunda</button></div>} />
      <div className="sticker mb-4 flex flex-wrap items-center gap-2 p-3">
        <div className="flex gap-1">{(['admin', 'customer'] as const).map((a) => <button key={a} onClick={() => setAud(a)} className={cn('rounded-full border-2 border-plum px-4 py-1.5 text-sm font-extrabold', aud === a ? 'bg-pink shadow-pop' : 'bg-cream')}>{a === 'admin' ? 'Untuk admin' : 'Untuk customer'}</button>)}</div>
        {aud === 'admin' && <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-pink-deep" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Belum dibaca saja</label>}
        <span className={selCls + ' hidden'} />
      </div>
      {loading && !data ? <Skeleton className="h-60" /> : !data?.length ? <EmptyState title="Belum ada notifikasi" /> : (
        <ul className="space-y-2">
          {data.map((n) => (
            <li key={n.id} className={cn('sticker flex flex-wrap items-start gap-3 p-4', !n.read_at && aud === 'admin' && 'bg-pink-soft')}>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{!n.read_at && aud === 'admin' && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-pink-deep" />}{n.title}</p>
                {n.body && <p className="text-sm">{n.body}</p>}
                <p className="text-xs text-plum-soft">{n.type} · {fmtDateTime(n.created_at)}{n.order_id && <> · <Link className="underline" href={`/admin/pesanan/${n.order_id}`}>buka pesanan</Link></>}</p>
              </div>
              {aud === 'customer' ? (
                <div className="text-right text-xs">
                  <span className={cn('rounded-full border-2 border-plum px-2 py-0.5 font-black', WA[n.wa_status])}>WA: {n.wa_status}</span>
                  {n.wa_error && <p className="max-w-[220px] text-red-700">{n.wa_error}</p>}
                  {['failed', 'skipped'].includes(n.wa_status) && n.wa_to && <button className="mt-1 block font-bold underline" onClick={() => resend(n)}>Kirim ulang</button>}
                </div>
              ) : <button className="chip-ink px-3 py-1 text-xs" onClick={() => mark(n)}>{n.read_at ? 'Tandai belum dibaca' : 'Tandai dibaca'}</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
