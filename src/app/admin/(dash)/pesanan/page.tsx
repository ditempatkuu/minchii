'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronRight, Search } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, fmtDateTime, rupiah } from '@/lib/format';
import { ORDER_STATUS, PAYMENT_STATUS } from '@/lib/status';
import type { Brand, OrderStatus, PaymentStatus } from '@/lib/types';
type PS = keyof typeof PAYMENT_STATUS;
import { PageHead } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { EmptyState, Skeleton, btn, input } from '@/components/ui';

interface Row { id: string; order_code: string; customer_name: string; customer_whatsapp: string; total: number; status: OrderStatus; created_at: string; pickup_type: string; pickup_time: string | null; fulfillment: 'pickup' | 'delivery'; payment_channel: 'whatsapp' | 'online'; is_v2: boolean }
const PAGE = 30;
const dayStart = (d: string) => `${d}T00:00:00+07:00`;
const nextDay = (d: string) => { const x = new Date(`${d}T00:00:00+07:00`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString(); };

function OrdersInner() {
  const params = useSearchParams();
  const [q, setQ] = useState('');
  const [qDebounced, setQDebounced] = useState('');
  const [status, setStatus] = useState<string>(params.get('status') ?? '');
  const [brand, setBrand] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [brands, setBrands] = useState<Brand[]>([]);

  useEffect(() => { const t = setTimeout(() => setQDebounced(q), 350); return () => clearTimeout(t); }, [q]);
  useEffect(() => { setPage(0); }, [qDebounced, status, brand, from, to]);
  useEffect(() => { supabaseBrowser().from('brands').select('*').order('sort_order').then(({ data }) => setBrands((data as Brand[]) ?? [])); }, []);

  const { data, loading, error } = useLive(async () => {
    const sb = supabaseBrowser();
    let ids: string[] | null = null;
    if (brand) {
      const items = await must(sb.from('order_items').select('order_id').eq('brand_id', brand).limit(2000));
      ids = Array.from(new Set((items as { order_id: string }[]).map((i) => i.order_id)));
      if (ids.length === 0) return { rows: [] as Row[], brandsOf: {} as Record<string, string[]>, pay: {} as Record<string, PS>, more: false };
    }
    let query = sb.from('orders').select('id,order_code,customer_name,customer_whatsapp,total,status,created_at,pickup_type,pickup_time,fulfillment,payment_channel,is_v2')
      .order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE);
    if (status) query = query.eq('status', status);
    if (ids) query = query.in('id', ids.slice(0, 500));
    if (from) query = query.gte('created_at', dayStart(from));
    if (to) query = query.lt('created_at', nextDay(to));
    const s = qDebounced.replace(/[^\p{L}\p{N} -]/gu, '').trim();
    if (s) query = query.or(`order_code.ilike.%${s}%,customer_name.ilike.%${s}%,customer_whatsapp.ilike.%${s.replace(/^0/, '62')}%`);
    const rows = (await must(query)) as Row[];
    const more = rows.length > PAGE;
    const list = rows.slice(0, PAGE);
    const oids = list.map((r) => r.id);
    const brandsOf: Record<string, string[]> = {};
    const pay: Record<string, PS> = {};
    if (oids.length) {
      const [its, pays] = await Promise.all([
        must(sb.from('order_items').select('order_id,brand_id').in('order_id', oids)),
        must(sb.from('payments').select('order_id,status').in('order_id', oids)),
      ]);
      (its as { order_id: string; brand_id: string }[]).forEach((i) => { (brandsOf[i.order_id] ??= []).includes(i.brand_id) || brandsOf[i.order_id].push(i.brand_id); });
      (pays as { order_id: string; status: PS }[]).forEach((p) => { pay[p.order_id] = p.status; });
    }
    return { rows: list, brandsOf, pay, more };
  }, ['orders', 'payments', 'notifications'], [qDebounced, status, brand, from, to, page]);

  const bName = useMemo(() => Object.fromEntries(brands.map((b) => [b.id, b])), [brands]);

  return (
    <div>
      <PageHead title="Order Management" desc="Semua pesanan masuk — diperbarui real-time." />
      <div className="mb-4 grid gap-2 rounded-3xl bg-white p-3 shadow-soft ring-1 ring-lav-soft sm:grid-cols-2 lg:grid-cols-5">
        <label className="relative lg:col-span-2">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-plum-soft" />
          <input className={cn(input, 'py-2.5 pl-9')} placeholder="Cari kode, nama, nomor WA…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className={cn(input, 'py-2.5')} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
          <option value="">Semua status</option>
          {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className={cn(input, 'py-2.5')} value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Filter brand">
          <option value="">Semua brand</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <div className="flex gap-2">
          <input type="date" className={cn(input, 'px-2 py-2.5 text-sm')} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" />
          <input type="date" className={cn(input, 'px-2 py-2.5 text-sm')} value={to} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" />
        </div>
      </div>

      {error && <p className="mb-3 rounded-2xl bg-red-50 p-3 font-bold text-red-700">{error}</p>}
      {loading && !data ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        : data && data.rows.length === 0 ? <EmptyState title="Tidak ada pesanan" text="Coba ubah filter." />
        : data && (
          <div className="overflow-hidden sticker">
            <table className="w-full text-sm">
              <thead className="hidden bg-lav-soft/60 text-left text-xs uppercase tracking-wider text-plum-soft md:table-header-group">
                <tr><th className="p-3">Order</th><th className="p-3">Pelanggan</th><th className="p-3">Brand</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3" /></tr>
              </thead>
              <tbody className="divide-y divide-lav-soft">
                {data.rows.map((r) => (
                  <tr key={r.id} className="block p-3 hover:bg-cream md:table-row md:p-0">
                    <td className="md:p-3">
                      <Link href={`/admin/pesanan/${r.id}`} className="font-black text-plum hover:underline">{r.order_code}</Link>
                      <p className="text-xs text-plum-soft">{fmtDateTime(r.created_at)} · {r.is_v2 ? `${r.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'} · ${r.payment_channel === 'online' ? 'Online' : 'WhatsApp'}` : 'pesanan lama'}</p>
                    </td>
                    <td className="md:p-3"><p className="font-bold">{r.customer_name}</p><p className="text-xs text-plum-soft">+{r.customer_whatsapp}</p></td>
                    <td className="md:p-3">
                      <div className="flex flex-wrap gap-1">
                        {(data.brandsOf[r.id] ?? []).map((b) => <span key={b} className="rounded-full px-2 py-0.5 text-[11px] font-black text-plum" style={{ background: `${bName[b]?.color ?? '#ddd'}55` }}>{bName[b]?.short_name ?? bName[b]?.name}</span>)}
                      </div>
                    </td>
                    <td className="font-black md:p-3">{rupiah(r.total)}</td>
                    <td className="md:p-3">
                      <div className="flex flex-wrap gap-1">
                        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-black', ORDER_STATUS[r.status].tone)}>{ORDER_STATUS[r.status].label}</span>
                        {data.pay[r.id] && <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-black', PAYMENT_STATUS[data.pay[r.id]].tone)}>{PAYMENT_STATUS[data.pay[r.id]].label}</span>}
                      </div>
                    </td>
                    <td className="hidden md:table-cell md:p-3"><Link href={`/admin/pesanan/${r.id}`} aria-label="Detail"><ChevronRight className="text-plum-soft" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {data && (page > 0 || data.more) && (
        <div className="mt-4 flex justify-center gap-2">
          <button className={btn.soft} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Sebelumnya</button>
          <span className="self-center text-sm font-bold">Hal. {page + 1}</span>
          <button className={btn.soft} disabled={!data.more} onClick={() => setPage((p) => p + 1)}>Berikutnya</button>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return <Suspense><OrdersInner /></Suspense>;
}
