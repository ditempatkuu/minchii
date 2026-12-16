'use client';
import { useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, rupiah } from '@/lib/format';
import { PageHead } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { Skeleton, input } from '@/components/ui';

interface Row { brand_id: string; name: string; color: string; items_sold: number; orders: number; revenue: number; top_product: { name: string; qty: number } | null }
type Metric = 'items_sold' | 'orders' | 'revenue';
const METRICS: { k: Metric; l: string }[] = [{ k: 'items_sold', l: 'Produk terjual' }, { k: 'orders', l: 'Jumlah pesanan' }, { k: 'revenue', l: 'Total penjualan' }];
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);

export default function LeaderboardPage() {
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(today());
  const [metric, setMetric] = useState<Metric>('items_sold');
  const { data, loading } = useLive<Row[]>(
    () => must(supabaseBrowser().rpc('admin_leaderboard', { p_from: from, p_to: to })) as Promise<Row[]>, ['orders'], [from, to]);
  const rows = [...(data ?? [])].sort((a, b) => b[metric] - a[metric]);
  const max = Math.max(1, ...rows.map((r) => r[metric]));
  const fmt = (r: Row) => (metric === 'revenue' ? rupiah(r.revenue) : metric === 'orders' ? `${r.orders} pesanan` : `${r.items_sold} cup`);

  return (
    <div>
      <PageHead title="Leaderboard brand" desc="Peringkat dari transaksi yang sudah dibayar (tidak termasuk batal & belum bayar)." />
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-3xl bg-white p-3 shadow-soft ring-1 ring-lav-soft">
        <label className="text-sm font-bold">Dari<input type="date" className={cn(input, 'mt-1 py-2')} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-sm font-bold">Sampai<input type="date" className={cn(input, 'mt-1 py-2')} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2">
          {METRICS.map((m) => (
            <button key={m.k} onClick={() => setMetric(m.k)} className={cn('rounded-full px-4 py-2 text-sm font-extrabold', metric === m.k ? 'bg-night text-white' : 'bg-lav-soft')}>{m.l}</button>
          ))}
        </div>
      </div>
      {loading && !data ? <Skeleton className="h-80" /> : (
        <ol className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.brand_id} className="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft">
              <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg font-black', i === 0 ? 'bg-butter' : i === 1 ? 'bg-lav-soft' : i === 2 ? 'bg-pink-soft' : 'bg-cream')}>
                {i === 0 ? <Crown size={20} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-lg font-black">{r.name}</p>
                  <p className="font-black">{fmt(r)}</p>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-lav-soft"><div className="h-full rounded-full" style={{ width: `${(r[metric] / max) * 100}%`, background: r.color }} /></div>
                <p className="mt-1 text-xs text-plum-soft">{r.items_sold} cup · {r.orders} pesanan · {rupiah(r.revenue)}{r.top_product ? ` · terpopuler: ${r.top_product.name} (${r.top_product.qty})` : ''}</p>
              </div>
            </li>
          ))}
          {rows.length === 0 && <li className="flex items-center gap-2 sticker p-6 text-plum-soft"><Trophy size={18} /> Belum ada data.</li>}
        </ol>
      )}
    </div>
  );
}
