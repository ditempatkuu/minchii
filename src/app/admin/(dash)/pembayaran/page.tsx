'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, rupiah } from '@/lib/format';
import { PAYMENT_STATUS } from '@/lib/status';
import { PageHead } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { selCls } from '@/components/admin/BrandOutletFilter';
import { EmptyState, Modal, Skeleton, btn } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface P { id: string; order_id: string; amount: number; status: keyof typeof PAYMENT_STATUS; channel: string; provider: string; payment_type: string | null;
  gateway_order_id: string | null; attempts: number; expires_at: string | null; paid_at: string | null; failure_reason: string | null; created_at: string; updated_at: string }
interface E { id: number; source: string; status: string; gateway_order_id: string | null; payload: unknown; created_at: string }

function Payments() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const order = useSearchParams().get('order') ?? '';
  const [status, setStatus] = useState(''); const [channel, setChannel] = useState('');
  const [ev, setEv] = useState<{ p: P; code: string; events: E[] } | null>(null);
  const { data, loading, reload } = useLive(async () => {
    let q = sb.from('payments').select('*').order('created_at', { ascending: false }).limit(200);
    if (status) q = q.eq('status', status);
    if (channel) q = q.eq('channel', channel);
    let ids: string[] | null = null;
    if (order) { const o = (await must(sb.from('orders').select('id').eq('order_code', order.toUpperCase()))) as { id: string }[]; ids = o.map((x) => x.id); if (!ids.length) return { rows: [] as P[], codes: {} as Record<string, string> }; q = q.in('order_id', ids); }
    const rows = (await must(q)) as P[];
    const codes: Record<string, string> = {};
    if (rows.length) ((await must(sb.from('orders').select('id,order_code').in('id', rows.map((r) => r.order_id)))) as { id: string; order_code: string }[]).forEach((o) => { codes[o.id] = o.order_code; });
    return { rows, codes };
  }, ['payments'], [status, channel, order]);

  const openEvents = async (p: P, code: string) => {
    const { data, error } = await sb.from('payment_events').select('*').eq('payment_id', p.id).order('created_at');
    if (error) toast(errMsg(error), 'error'); else setEv({ p, code, events: (data as E[]) ?? [] });
  };
  const expire = async () => {
    const { data, error } = await sb.rpc('expire_stale_payments');
    if (error) toast(errMsg(error), 'error'); else { toast(`${data ?? 0} tagihan ditandai kedaluwarsa`); reload(); }
  };

  return (
    <div>
      <PageHead title="Payment Management" desc="Status pembayaran terpisah dari status pesanan. Online = diverifikasi webhook." action={<button className={btn.soft} onClick={expire}><RefreshCw size={16} /> Cek tagihan kedaluwarsa</button>} />
      <div className="sticker mb-4 flex flex-wrap gap-2 p-3">
        <select aria-label="Status" className={selCls} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua status</option>{Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select aria-label="Kanal" className={selCls} value={channel} onChange={(e) => setChannel(e.target.value)}><option value="">Semua kanal</option><option value="whatsapp">WhatsApp</option><option value="online">Online</option></select>
        {order && <Link href="/admin/pembayaran" className="chip-ink px-3 py-2 text-sm">Order {order} ✕</Link>}
      </div>
      {loading && !data ? <Skeleton className="h-60" /> : !data?.rows.length ? <EmptyState title="Belum ada transaksi" /> : (
        <div className="sticker overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b-[2.5px] border-plum bg-lav text-left text-xs uppercase"><tr><th className="p-3">Order</th><th className="p-3">Kanal</th><th className="p-3 text-right">Jumlah</th><th className="p-3">Status</th><th className="p-3">Jenis / ID gateway</th><th className="p-3">Waktu</th><th className="p-3" /></tr></thead>
            <tbody className="divide-y-2 divide-dashed divide-plum/20">
              {data.rows.map((p) => (
                <tr key={p.id}>
                  <td className="p-3"><Link className="font-bold underline" href={`/admin/pesanan/${p.order_id}`}>{data.codes[p.order_id]}</Link></td>
                  <td className="p-3">{p.channel === 'online' ? `Online · ${p.provider}` : 'WhatsApp'}</td>
                  <td className="p-3 text-right font-bold">{rupiah(p.amount)}</td>
                  <td className="p-3"><span className={cn('rounded-full border-2 border-plum px-2 py-0.5 text-xs font-black', PAYMENT_STATUS[p.status].tone)}>{PAYMENT_STATUS[p.status].label}</span>{p.failure_reason && <div className="text-xs text-red-700">{p.failure_reason}</div>}</td>
                  <td className="p-3 text-xs">{p.payment_type ?? '-'}<div className="font-mono">{p.gateway_order_id ?? ''}</div></td>
                  <td className="p-3 text-xs">Dibuat {fmtDateTime(p.created_at)}{p.paid_at && <div>Lunas {fmtDateTime(p.paid_at)}</div>}{p.expires_at && !p.paid_at && <div>Exp {fmtDateTime(p.expires_at)}</div>}</td>
                  <td className="p-3"><button className="chip-ink px-3 py-1 text-xs" onClick={() => openEvents(p, data.codes[p.order_id])}>Riwayat</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!ev} onClose={() => setEv(null)} wide title={ev ? `Riwayat transaksi ${ev.code}` : ''}>
        {ev && (
          <ol className="space-y-2 text-sm">
            {ev.events.length === 0 && <li className="text-plum-soft">Belum ada event.</li>}
            {ev.events.map((e) => (
              <li key={e.id} className="rounded-2xl border-2 border-plum/30 bg-white p-3">
                <p><b>{e.status}</b> · {e.source}{e.gateway_order_id ? ` · ${e.gateway_order_id}` : ''} · {fmtDateTime(e.created_at)}</p>
                {e.payload != null && <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-lav-soft p-2 text-[11px]">{JSON.stringify(e.payload, null, 1)}</pre>}
              </li>
            ))}
          </ol>
        )}
      </Modal>
    </div>
  );
}
export default function PaymentsPage() { return <Suspense><Payments /></Suspense>; }
