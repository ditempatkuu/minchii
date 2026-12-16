'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MessageCircle, Search } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, rupiah } from '@/lib/format';
import { ORDER_STATUS, PAYMENT_STATUS } from '@/lib/status';
import { PageHead } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { selCls } from '@/components/admin/BrandOutletFilter';
import { EmptyState, Modal, Skeleton } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface C { id: string; name: string; whatsapp: string; created_at: string; last_order_at: string | null; orders: number; paid_total: number; last_order_code: string | null }
interface O { id: string; order_code: string; status: keyof typeof ORDER_STATUS; total: number; created_at: string; fulfillment: string; payment_status: keyof typeof PAYMENT_STATUS | null; brands: string | null }

function Customers() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const params = useSearchParams();
  const [q, setQ] = useState(''); const [qq, setQq] = useState('');
  const [sel, setSel] = useState<{ c: C | null; orders: O[] } | null>(null);
  const { data, loading } = useLive<C[]>(() => must(sb.rpc('admin_customers', { p_q: qq || null })) as Promise<C[]>, [], [qq]);

  const open = async (c: C | null, id: string) => {
    const { data, error } = await sb.rpc('admin_customer_orders', { p_user_id: id });
    if (error) { toast(errMsg(error), 'error'); return; }
    setSel({ c, orders: (data as O[]) ?? [] });
  };
  useEffect(() => { const id = params.get('id'); if (id) open(null, id); }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHead title="Customer" desc="Data pelanggan hanya terlihat oleh admin." />
      <form className="sticker mb-4 flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); setQq(q); }}>
        <div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-plum-soft" />
          <input className={cn(selCls, 'w-full pl-8')} placeholder="Cari nama / nomor WhatsApp" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="chip-ink px-4">Cari</button>
      </form>
      {loading && !data ? <Skeleton className="h-60" /> : !data?.length ? <EmptyState title="Belum ada customer" /> : (
        <div className="sticker overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b-[2.5px] border-plum bg-lav text-left text-xs uppercase"><tr><th className="p-3">Nama</th><th className="p-3">WhatsApp</th><th className="p-3 text-right">Pesanan</th><th className="p-3 text-right">Total lunas</th><th className="p-3">Terakhir</th></tr></thead>
            <tbody className="divide-y-2 divide-dashed divide-plum/20">
              {data.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-pink-soft/50" onClick={() => open(c, c.id)}>
                  <td className="p-3 font-bold">{c.name}</td><td className="p-3">+{c.whatsapp}</td>
                  <td className="p-3 text-right">{c.orders}</td><td className="p-3 text-right font-bold">{rupiah(c.paid_total)}</td>
                  <td className="p-3 text-xs">{fmtDateTime(c.last_order_at)}<div className="text-plum-soft">{c.last_order_code}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel?.c ? sel.c.name : 'Riwayat customer'}>
        {sel && (
          <div className="space-y-2">
            {sel.c && <a href={`https://wa.me/${sel.c.whatsapp}`} target="_blank" rel="noopener noreferrer" className="chip-ink inline-flex items-center gap-1 px-3 py-1.5 text-sm"><MessageCircle size={15} /> +{sel.c.whatsapp}</a>}
            {sel.orders.map((o) => (
              <Link key={o.id} href={`/admin/pesanan/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-plum/30 bg-white p-3 text-sm hover:border-plum">
                <span><b>{o.order_code}</b> · {fmtDateTime(o.created_at)}<br /><span className="text-xs text-plum-soft">{o.brands} · {o.fulfillment}</span></span>
                <span className="text-right"><b>{rupiah(o.total)}</b><br /><span className={cn('rounded-full px-2 py-0.5 text-[10px] font-black', ORDER_STATUS[o.status].tone)}>{ORDER_STATUS[o.status].label}</span></span>
              </Link>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
export default function CustomerPage() { return <Suspense><Customers /></Suspense>; }
