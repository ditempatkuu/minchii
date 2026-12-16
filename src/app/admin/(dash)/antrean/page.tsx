'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { History, Search } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, fmtTime } from '@/lib/format';
import { ORDER_STATUS, PAYMENT_STATUS, QUEUE_STATE } from '@/lib/status';
import type { QueueState } from '@/lib/types';
import { PageHead } from '@/components/admin/AdminShell';
import { AppQueueInput } from '@/components/admin/AppQueueInput';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, OutletSelect, selCls, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { EmptyState, Modal, Skeleton, btn } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface Row {
  id: string; queue_number: string; seq: number; queue_date: string; status: QueueState; order_id: string; order_code: string; sub_code: string;
  customer_name: string; customer_whatsapp: string; customer_location: string | null; brand_name: string; brand_color: string;
  outlet_name: string; outlet_city: string; items: string; ordered_at: string; fulfillment: 'pickup' | 'delivery'; notes: string | null;
  pickup_time: string | null; order_status: keyof typeof ORDER_STATUS; payment_status: keyof typeof PAYMENT_STATUS;
}
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const NEXT: Partial<Record<QueueState, QueueState>> = { confirmed: 'processing', processing: 'ready', ready: 'completed' };

export default function QueuePage() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { brands, outlets } = useBrandsOutlets();
  const [date, setDate] = useState(today());
  const [brand, setBrand] = useState('');
  const [outlet, setOutlet] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [qq, setQq] = useState('');
  const [history, setHistory] = useState(false);
  const [detail, setDetail] = useState<{ row: Row; events: { from: string | null; to: string; note: string | null; at: string; actor: string | null }[] } | null>(null);

  const { data, loading, reload } = useLive<Row[]>(
    () => must(sb.rpc('admin_queue_list', { p_date: history ? null : date || null, p_brand: brand || null, p_outlet: outlet || null, p_status: status || null, p_q: qq || null, p_include_history: history })) as Promise<Row[]>,
    ['order_queues', 'orders'], [date, brand, outlet, status, qq, history]);

  const setState = async (r: Row, s: QueueState) => {
    const { error } = await sb.rpc('admin_set_queue_state', { p_queue_id: r.id, p_status: s, p_note: null });
    if (error) toast(errMsg(error), 'error'); else { toast(`${r.queue_number} → ${QUEUE_STATE[s].label}`); reload(); }
  };
  const openDetail = async (row: Row) => {
    const { data, error } = await sb.rpc('admin_queue_history', { p_queue_id: row.id });
    if (error) { toast(errMsg(error), 'error'); return; }
    setDetail({ row, events: data ?? [] });
  };
  const [appNo, setAppNo] = useState<Record<string, string | null>>({});
  const loadApp = useCallback(async (ids: string[]) => {
    if (!ids.length) { setAppNo({}); return; }
    const { data: rows } = await sb.rpc('admin_app_queue_numbers', { p_ids: ids });
    setAppNo(Object.fromEntries(((rows ?? []) as { id: string; app_queue_number: string | null }[]).map((r) => [r.id, r.app_queue_number])));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { loadApp((data ?? []).map((r) => r.id)); }, [data, loadApp]);
  const counts = (data ?? []).reduce<Record<string, number>>((a, r) => { a[r.status] = (a[r.status] ?? 0) + 1; return a; }, {});

  return (
    <div>
      <PageHead title="Queue Management" desc="Antrean customer per outlet & tanggal operasional. Nomor antrean ≠ nomor order. Ketik nomor antrean dari aplikasi outlet di kolom No. aplikasi agar tampil ke customer." />
      <div className="sticker mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <input type="date" aria-label="Tanggal operasional" className={selCls} value={date} disabled={history} onChange={(e) => setDate(e.target.value)} />
        <BrandSelect brands={brands} value={brand} onChange={(v) => { setBrand(v); setOutlet(''); }} />
        <OutletSelect outlets={outlets} brandId={brand} value={outlet} onChange={setOutlet} />
        <select aria-label="Status" className={selCls} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua status</option>{Object.entries(QUEUE_STATE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <form className="relative" onSubmit={(e) => { e.preventDefault(); setQq(q); }}>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-plum-soft" />
          <input className={cn(selCls, 'w-full pl-8')} placeholder="Nama / no. order / #001" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setQq(q)} />
        </form>
        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="accent-pink-deep" checked={history} onChange={(e) => setHistory(e.target.checked)} /> Riwayat semua tanggal</label>
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-xs font-black">
        {Object.entries(QUEUE_STATE).map(([k, v]) => <span key={k} className={cn('rounded-full border-2 border-plum px-2.5 py-1', v.tone)}>{v.label}: {counts[k] ?? 0}</span>)}
      </div>

      {loading && !data ? <Skeleton className="h-72" /> : !data?.length ? <EmptyState title="Belum ada antrean" text="Antrean muncul otomatis saat customer checkout." /> : (
        <div className="sticker overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="border-b-[2.5px] border-plum bg-lav text-left text-xs uppercase tracking-wider">
              <tr><th className="p-3">No.</th><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Brand · Outlet</th><th className="p-3">Menu</th><th className="p-3">Waktu</th><th className="p-3">Status</th><th className="p-3">No. aplikasi</th><th className="p-3" /></tr>
            </thead>
            <tbody className="divide-y-2 divide-dashed divide-plum/20">
              {data.map((r) => (
                <tr key={r.id} className={cn(r.status === 'processing' && 'bg-pink-soft/60', ['completed', 'cancelled'].includes(r.status) && 'opacity-60')}>
                  <td className="p-3 font-display text-2xl font-extrabold">{r.queue_number}<div className="text-[10px] font-bold text-plum-soft">{r.queue_date}</div></td>
                  <td className="p-3"><Link className="font-bold underline" href={`/admin/pesanan/${r.order_id}`}>{r.order_code}</Link><div className="text-xs text-plum-soft">{r.sub_code}</div>
                    <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-black', PAYMENT_STATUS[r.payment_status].tone)}>{PAYMENT_STATUS[r.payment_status].label}</span></td>
                  <td className="p-3"><b>{r.customer_name}</b><div className="text-xs">+{r.customer_whatsapp}</div>{r.customer_location && <div className="text-xs text-plum-soft">📍 {r.customer_location}</div>}</td>
                  <td className="p-3"><span className="rounded-full px-2 py-0.5 text-xs font-black" style={{ background: `${r.brand_color}66` }}>{r.brand_name}</span><div className="text-xs">{r.outlet_name}, {r.outlet_city}</div></td>
                  <td className="max-w-[240px] p-3 text-xs">{r.items}{r.notes && <div className="italic text-plum-soft">“{r.notes}”</div>}</td>
                  <td className="p-3 text-xs">{fmtTime(r.ordered_at)}<div>{r.fulfillment === 'delivery' ? 'Delivery' : r.pickup_time ? `Pickup ${fmtDateTime(r.pickup_time)}` : 'Pickup'}</div></td>
                  <td className="p-3">
                    <select aria-label={`Status ${r.queue_number}`} className="rounded-xl border-2 border-plum bg-cream px-2 py-1 text-xs font-bold" value={r.status}
                      disabled={r.status === 'cancelled'} onChange={(e) => setState(r, e.target.value as QueueState)}>
                      {Object.entries(QUEUE_STATE).filter(([k]) => k !== 'cancelled' || r.status === 'cancelled').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </td>
                  <td className="p-3"><div className="w-28"><AppQueueInput queueId={r.id} value={appNo[r.id]} disabled={r.status === 'cancelled'} onSaved={() => loadApp((data ?? []).map((x) => x.id))} /></div></td>
                  <td className="whitespace-nowrap p-3">
                    {NEXT[r.status] && <button className={cn(btn.primary, 'mr-1 px-3 py-1.5 text-xs')} onClick={() => setState(r, NEXT[r.status]!)}>{QUEUE_STATE[NEXT[r.status]!].label}</button>}
                    <button aria-label="Detail & riwayat" className={cn(btn.ghost, 'px-2 py-1.5')} onClick={() => openDetail(r)}><History size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Antrean ${detail.row.queue_number} — ${detail.row.outlet_name}` : ''}>
        {detail && (
          <div className="space-y-3 text-sm">
            <div className="rounded-2xl border-2 border-plum bg-white p-3">
              <p><b>{detail.row.customer_name}</b> · +{detail.row.customer_whatsapp}</p>
              <p>Order {detail.row.order_code} · {detail.row.sub_code}</p>
              <p>{detail.row.items}</p>
              <p>Status pesanan: {ORDER_STATUS[detail.row.order_status].label} · Bayar: {PAYMENT_STATUS[detail.row.payment_status].label}</p>
            </div>
            <h3 className="font-extrabold">Riwayat antrean</h3>
            <ol className="space-y-1 border-l-[2.5px] border-plum pl-3">
              <li>Waiting · {fmtDateTime(detail.row.ordered_at)}</li>
              {detail.events.map((e, i) => <li key={i}>{QUEUE_STATE[e.to as QueueState].label} · {fmtDateTime(e.at)}{e.actor ? ` · ${e.actor}` : ''}{e.note ? ` · ${e.note}` : ''}</li>)}
            </ol>
          </div>
        )}
      </Modal>
    </div>
  );
}
