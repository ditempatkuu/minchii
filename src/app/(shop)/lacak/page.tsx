'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, History, Search, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, rupiah } from '@/lib/format';
import { getLocalOrders, removeLocalOrder, saveLocalOrder, type LocalOrderRef } from '@/lib/local-orders';
import { ORDER_STATUS } from '@/lib/status';
import type { OrderViewV2 as OrderView } from '@/lib/types';
import { btn, card, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

export default function TrackPage() {
  const router = useRouter();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [l4, setL4] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<(LocalOrderRef & { view?: OrderView | null })[]>([]);

  useEffect(() => {
    const refs = getLocalOrders();
    setHistory(refs);
    const sb = supabaseBrowser();
    Promise.all(refs.slice(0, 10).map((r) => sb.rpc('get_order_public_v2', { p_code: r.code, p_wa_last4: r.last4 }).then(({ data }) => ({ ...r, view: data as OrderView | null }))))
      .then((withView) => setHistory([...withView, ...refs.slice(10)]));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c || !/^\d{4}$/.test(l4)) { toast('Isi nomor order & 4 digit terakhir WhatsApp', 'error'); return; }
    setBusy(true);
    const { data, error } = await supabaseBrowser().rpc('get_order_public_v2', { p_code: c, p_wa_last4: l4 });
    setBusy(false);
    if (error) { toast(errMsg(error), 'error'); return; }
    if (!data) { toast('Pesanan tidak ditemukan / nomor tidak cocok', 'error'); return; }
    const v = data as OrderView;
    saveLocalOrder({ code: v.order_code, last4: l4, created_at: v.created_at, total: v.total });
    router.push(`/pesanan/${v.order_code}`);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="title-pop text-4xl">Pesananku</h1>
      <p className="text-plum-soft">Masukkan nomor order dan 4 digit terakhir nomor WhatsApp saat checkout.</p>
      <form onSubmit={submit} className={cn(card, 'mt-5 space-y-3 p-5')}>
        <label className="block">
          <span className="mb-1 block text-sm font-extrabold">Nomor order</span>
          <input className={cn(input, 'uppercase tracking-wider')} placeholder="MC261208-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoCapitalize="characters" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-extrabold">4 digit terakhir WhatsApp</span>
          <input className={cn(input, 'tracking-[0.4em]')} inputMode="numeric" placeholder="1234" maxLength={4} value={l4} onChange={(e) => setL4(e.target.value.replace(/\D/g, ''))} />
        </label>
        <button className={cn(btn.primary, 'w-full')} disabled={busy}><Search size={18} /> {busy ? 'Mencari…' : 'Lacak'}</button>
      </form>

      <section className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 text-xl font-black"><History size={20} /> Riwayat pesanan di perangkat ini</h2>
        {history.length === 0 ? (
          <p className="sticker p-5 text-center text-plum-soft">Belum ada pesanan dari perangkat ini.</p>
        ) : (
          <ul className="space-y-2">
            {history.map((h) => {
              const st = h.view ? ORDER_STATUS[h.view.status] : null;
              return (
                <li key={h.code} className="sticker flex items-center gap-2 p-3 pl-4">
                  <Link href={`/pesanan/${h.code}`} className="flex min-w-0 flex-1 items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-black">{h.code}</p>
                      <p className="text-xs text-plum-soft">{fmtDateTime(h.created_at)}{h.total ? ` · ${rupiah(h.total)}` : ''}</p>
                    </div>
                    {st ? <span className={cn('shrink-0 rounded-full px-2 py-1 text-[11px] font-black', st.tone)}>{st.label}</span> : h.view === null ? <span className="text-xs text-plum-soft">tidak ditemukan</span> : null}
                    <ChevronRight size={18} className="shrink-0 text-plum-soft" />
                  </Link>
                  <button aria-label={`Hapus ${h.code} dari riwayat`} className="rounded-full p-2 text-plum-soft hover:bg-red-50 hover:text-red-600"
                    onClick={() => { removeLocalOrder(h.code); setHistory((x) => x.filter((y) => y.code !== h.code)); }}><Trash2 size={16} /></button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-xs text-plum-soft">Riwayat hanya menyimpan nomor order di perangkat ini. Data pesanan tetap tersimpan aman di server.</p>
      </section>
    </div>
  );
}
