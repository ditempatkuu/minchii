'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { rupiah } from '@/lib/format';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, selCls, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { Skeleton, btn } from '@/components/ui';

interface Row { date: string; orders: number; subtotal: number; service_fee: number; delivery_fee: number; discount: number; total: number }
interface Rep { totals: { orders: number; subtotal: number; service_fee: number; delivery_fee: number; discount: number; total: number; legacy_total: number };
  daily: Row[]; by_brand: { brand: string; orders: number; total: number; service_fee: number }[]; by_channel: { channel: string; payment_type: string; orders: number; total: number }[] }
const d0 = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);

export default function ReportPage() { return <RequireRole min="admin"><Report /></RequireRole>; }

function Report() {
  const { brands } = useBrandsOutlets();
  const [from, setFrom] = useState(d0(29)); const [to, setTo] = useState(d0(0)); const [brand, setBrand] = useState('');
  const { data, loading } = useLive<Rep>(() => must(supabaseBrowser().rpc('admin_financial_report', { p_from: from, p_to: to, p_brand: brand || null })) as Promise<Rep>, ['payments'], [from, to, brand]);

  const csv = () => {
    if (!data) return;
    const head = 'tanggal,pesanan,subtotal_menu,biaya_jasa,ongkir,diskon,total\n';
    const body = data.daily.map((r) => [r.date, r.orders, r.subtotal, r.service_fee, r.delivery_fee, r.discount, r.total].join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `laporan-minchii-${from}-${to}.csv` }); a.click(); URL.revokeObjectURL(url);
  };
  const T = data?.totals;
  return (
    <div>
      <PageHead title="Financial Reports" desc="Hanya pesanan yang pembayarannya berstatus lunas." action={<button className={btn.soft} onClick={csv} disabled={!data}><Download size={16} /> Unduh CSV</button>} />
      <div className="sticker mb-4 flex flex-wrap items-end gap-2 p-3">
        <label className="text-xs font-bold">Dari<input type="date" className={`${selCls} mt-1 block`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs font-bold">Sampai<input type="date" className={`${selCls} mt-1 block`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="text-xs font-bold">Brand<div className="mt-1"><BrandSelect brands={brands} value={brand} onChange={setBrand} /></div></label>
      </div>
      {loading && !data ? <Skeleton className="h-72" /> : T && data && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[['Pesanan lunas', String(T.orders)], ['Penjualan menu', rupiah(T.subtotal)], ['Biaya jasa', rupiah(T.service_fee)], ['Ongkir', rupiah(T.delivery_fee)], ['Diskon', '−' + rupiah(T.discount)], ['Total diterima', rupiah(T.total + T.legacy_total)]].map(([l, v]) => (
              <div key={l} className="sticker p-4"><p className="font-display text-xl font-extrabold">{v}</p><p className="text-xs font-bold text-plum-soft">{l}</p></div>
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="sticker p-4"><h2 className="mb-2 font-display text-lg font-extrabold">Per brand</h2>
              <table className="w-full text-sm"><tbody>{data.by_brand.map((b) => <tr key={b.brand} className="border-b border-dashed border-plum/20"><td className="py-1.5 font-bold">{b.brand}</td><td className="text-right">{b.orders} sub-pesanan</td><td className="text-right font-bold">{rupiah(b.total)}</td></tr>)}</tbody></table>
              {!data.by_brand.length && <p className="text-sm text-plum-soft">Belum ada data.</p>}</section>
            <section className="sticker p-4"><h2 className="mb-2 font-display text-lg font-extrabold">Per metode pembayaran</h2>
              <table className="w-full text-sm"><tbody>{data.by_channel.map((c, i) => <tr key={i} className="border-b border-dashed border-plum/20"><td className="py-1.5 font-bold">{c.channel === 'online' ? 'Online' : 'WhatsApp'}</td><td>{c.payment_type}</td><td className="text-right">{c.orders}×</td><td className="text-right font-bold">{rupiah(c.total)}</td></tr>)}</tbody></table>
              {!data.by_channel.length && <p className="text-sm text-plum-soft">Belum ada data.</p>}</section>
          </div>
          <section className="sticker overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b-[2.5px] border-plum bg-lav text-left text-xs uppercase"><tr><th className="p-3">Tanggal</th><th className="p-3 text-right">Pesanan</th><th className="p-3 text-right">Menu</th><th className="p-3 text-right">Jasa</th><th className="p-3 text-right">Ongkir</th><th className="p-3 text-right">Diskon</th><th className="p-3 text-right">Total</th></tr></thead>
              <tbody className="divide-y-2 divide-dashed divide-plum/20">{data.daily.map((r) => <tr key={r.date}><td className="p-3 font-bold">{r.date}</td><td className="p-3 text-right">{r.orders}</td><td className="p-3 text-right">{rupiah(r.subtotal)}</td><td className="p-3 text-right">{rupiah(r.service_fee)}</td><td className="p-3 text-right">{rupiah(r.delivery_fee)}</td><td className="p-3 text-right">−{rupiah(r.discount)}</td><td className="p-3 text-right font-bold">{rupiah(r.total)}</td></tr>)}</tbody>
            </table>
            {!data.daily.length && <p className="p-4 text-sm text-plum-soft">Belum ada transaksi lunas pada periode ini.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
