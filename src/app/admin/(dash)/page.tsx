'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Activity, Ban, CheckCircle2, Clock, CreditCard, ListOrdered, Loader2, ShoppingBag, Sparkles, Wallet } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { fmtDateTime, rupiah } from '@/lib/format';
import { PageHead } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { SalesChart } from '@/components/admin/SalesChart';
import { BrandSelect, selCls, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { Skeleton } from '@/components/ui';

interface Overview {
  total_orders: number; new_orders: number; processing: number; completed: number; cancelled: number;
  payments_paid: number; payments_pending: number; transaction_total: number; active_queue: number; waiting_confirmation: number;
  revenue: { subtotal: number; service_fee: number; delivery_fee: number; discount: number };
  daily: { date: string; revenue: number; orders: number }[];
  recent: { type: string; title: string; body: string | null; at: string; order_id: string | null; read_at: string | null }[];
}
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);

export default function OverviewPage() {
  const { brands } = useBrandsOutlets();
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(today());
  const [brand, setBrand] = useState('');
  const { data, loading, error } = useLive<Overview>(
    () => must(supabaseBrowser().rpc('admin_overview_v2', { p_from: from, p_to: to, p_brand: brand || null })) as Promise<Overview>,
    ['orders', 'payments', 'order_queues'], [from, to, brand]);

  const cards = data ? [
    { l: 'Total pesanan', v: data.total_orders, i: ShoppingBag, c: 'bg-pink-soft' },
    { l: 'Pesanan baru', v: data.new_orders, i: Sparkles, c: 'bg-butter', h: `${data.waiting_confirmation} menunggu konfirmasi`, href: '/admin/pesanan?status=menunggu_konfirmasi' },
    { l: 'Diproses', v: data.processing, i: Loader2, c: 'bg-lav-soft' },
    { l: 'Selesai', v: data.completed, i: CheckCircle2, c: 'bg-emerald-50' },
    { l: 'Dibatalkan', v: data.cancelled, i: Ban, c: 'bg-red-50' },
    { l: 'Pembayaran berhasil', v: data.payments_paid, i: CreditCard, c: 'bg-emerald-50' },
    { l: 'Pembayaran tertunda', v: data.payments_pending, i: Clock, c: 'bg-butter' },
    { l: 'Total transaksi', v: rupiah(data.transaction_total), i: Wallet, c: 'bg-pink-soft' },
    { l: 'Antrean aktif hari ini', v: data.active_queue, i: ListOrdered, c: 'bg-lav-soft', href: '/admin/antrean' },
  ] : [];

  return (
    <div>
      <PageHead title="Dashboard" desc="Ringkasan operasional — diperbarui otomatis." />
      <div className="sticker mb-5 flex flex-wrap items-end gap-3 p-3">
        <label className="text-xs font-bold">Dari<input type="date" className={`${selCls} mt-1 block`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs font-bold">Sampai<input type="date" className={`${selCls} mt-1 block`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="text-xs font-bold">Brand<div className="mt-1"><BrandSelect brands={brands} value={brand} onChange={setBrand} /></div></label>
        <div className="flex gap-1">{[['Hari ini', 0], ['7 hari', 6], ['30 hari', 29]].map(([l, n]) => (
          <button key={l} className="chip-ink px-3 py-1.5 text-xs" onClick={() => { setFrom(daysAgo(n as number)); setTo(today()); }}>{l}</button>))}</div>
      </div>
      {error && <p className="mb-4 rounded-2xl border-2 border-plum bg-red-50 p-3 font-bold text-red-700">{error}</p>}
      {loading && !data ? <div className="grid gap-3 sm:grid-cols-3">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div> : data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {cards.map((c) => {
              const body = (<div className={`sticker h-full p-4 ${c.c}`}><c.i size={20} /><p className="mt-2 font-display text-2xl font-extrabold">{c.v}</p><p className="text-sm font-bold text-plum-soft">{c.l}</p>{c.h && <p className="text-xs">{c.h}</p>}</div>);
              return c.href ? <Link key={c.l} href={c.href} className="transition hover:-translate-y-0.5">{body}</Link> : <div key={c.l}>{body}</div>;
            })}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
            <section className="sticker p-5">
              <h2 className="mb-1 font-display text-xl font-extrabold">Pendapatan (lunas)</h2>
              {!brand && <p className="mb-3 text-xs text-plum-soft">Menu {rupiah(data.revenue.subtotal)} · biaya jasa {rupiah(data.revenue.service_fee)} · ongkir {rupiah(data.revenue.delivery_fee)} · diskon −{rupiah(data.revenue.discount)}</p>}
              <SalesChart data={data.daily} />
            </section>
            <section className="sticker p-5">
              <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold"><Activity size={18} /> Aktivitas terbaru</h2>
              <ul className="space-y-1">
                {data.recent.length === 0 && <li className="text-sm text-plum-soft">Belum ada aktivitas.</li>}
                {data.recent.map((r, i) => (
                  <li key={i}>
                    <Link href={r.order_id ? `/admin/pesanan/${r.order_id}` : '/admin/notifikasi'} className="block rounded-2xl p-2 hover:bg-pink-soft">
                      <p className="text-sm font-extrabold">{!r.read_at && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-pink-deep" />}{r.title}</p>
                      <p className="truncate text-xs text-plum-soft">{r.body} · {fmtDateTime(r.at)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
