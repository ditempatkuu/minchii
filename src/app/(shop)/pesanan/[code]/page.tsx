'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Bell, Bike, Check, Copy, CreditCard, MapPin, MessageCircle, RefreshCw, Store, Ticket, Wifi } from 'lucide-react';
import { channelName, supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDate, fmtDateTime, minutesLabel, rupiah } from '@/lib/format';
import { findLast4, saveLocalOrder } from '@/lib/local-orders';
import { ORDER_STATUS, PAYMENT_STATUS, QUEUE_STATE } from '@/lib/status';
import { buildOrderWaMessageV2, waLink } from '@/lib/whatsapp';
import type { OrderViewV2, StoreSettings } from '@/lib/types';
import { Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { Bunny } from '@/components/Mascot';

const FLOW_PICKUP = ['menunggu_konfirmasi', 'menunggu_pembayaran', 'pesanan_diterima', 'sedang_diproses', 'siap_diambil', 'selesai'];
const FLOW_DELIVERY = ['menunggu_konfirmasi', 'menunggu_pembayaran', 'pesanan_diterima', 'sedang_diproses', 'siap_diambil', 'sedang_dikirim', 'selesai'];

export default function OrderPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw).toUpperCase();
  const sp = useSearchParams();
  const isNew = sp.get('baru') === '1';
  const backFromPay = sp.get('bayar') === 'selesai';
  const toast = useToast();
  const [last4, setLast4] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [o, setO] = useState<OrderViewV2 | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [state, setState] = useState<'need' | 'loading' | 'ok' | 'notfound'>('loading');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const l4 = findLast4(code);
    if (l4) setLast4(l4); else setState('need');
    supabaseBrowser().from('store_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setSettings(data as StoreSettings));
  }, [code]);

  const load = useCallback(async (l4: string, quiet = false) => {
    const { data, error } = await supabaseBrowser().rpc('get_order_public_v2', { p_code: code, p_wa_last4: l4 });
    if (error) { if (!quiet) toast(errMsg(error), 'error'); return; }
    if (!data) { setState('notfound'); return; }
    setO(data as OrderViewV2); setState('ok');
  }, [code, toast]);

  useEffect(() => { if (last4) load(last4); }, [last4, load]);
  useEffect(() => { if (o && last4 && !findLast4(o.order_code)) saveLocalOrder({ code: o.order_code, last4, created_at: o.created_at, total: o.total }); }, [o, last4]);

  // realtime antrean + polling (status pembayaran dari webhook)
  useEffect(() => {
    if (!last4 || state !== 'ok') return;
    const sb = supabaseBrowser();
    let t: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => load(last4, true), 500); };
    const ch = sb.channel(channelName(`order-${code}`)).on('postgres_changes', { event: '*', schema: 'public', table: 'order_queues' }, refresh).subscribe();
    const iv = setInterval(() => document.visibilityState === 'visible' && load(last4, true), backFromPay ? 5000 : 15000);
    return () => { clearTimeout(t); clearInterval(iv); sb.removeChannel(ch); };
  }, [last4, state, code, load, backFromPay]);

  if (state === 'need' || state === 'notfound') {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="notebook"><div className="notebook-paper p-6 text-center">
          <Bunny size={96} className="mx-auto" />
          <h1 className="font-display text-2xl font-extrabold">Verifikasi pesanan</h1>
          <p className="text-sm text-plum-soft">Masukkan 4 digit terakhir WhatsApp untuk pesanan <b>{code}</b>.</p>
          {state === 'notfound' && <p className="mt-2 text-sm font-bold text-red-600">Pesanan tidak ditemukan atau nomor tidak cocok.</p>}
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(pin)) { setLast4(pin); setState('loading'); } }}>
            <input className={cn(input, 'text-center text-lg tracking-[0.5em]')} inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••" aria-label="4 digit terakhir WhatsApp" />
            <button className={btn.primary}>Lihat</button>
          </form>
        </div></div>
      </div>
    );
  }
  if (!o) return <div className="mx-auto max-w-3xl space-y-3 px-4 py-8"><Skeleton className="h-28" /><Skeleton className="h-72" /></div>;

  const st = ORDER_STATUS[o.status];
  const pay = o.payment;
  const flow = o.fulfillment === 'delivery' ? FLOW_DELIVERY : FLOW_PICKUP;
  const fi = flow.indexOf(o.status === 'menunggu_verifikasi' ? 'menunggu_pembayaran' : o.status === 'pembayaran_dikonfirmasi' ? 'pesanan_diterima' : o.status);
  const unpaid = pay && ['unpaid', 'pending', 'failed', 'expired', 'waiting_verification'].includes(pay.status) && o.status !== 'dibatalkan';
  const copy = (t: string, label: string) => navigator.clipboard?.writeText(t).then(() => toast(`${label} disalin`)).catch(() => {});

  const payOnline = async () => {
    setPaying(true);
    try {
      const res = await fetch('/api/payments/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: o.order_code, last4 }) });
      const j = await res.json();
      if (!res.ok || !j.redirect_url) throw new Error(j.error || 'Gagal membuat tagihan');
      window.location.href = j.redirect_url;
    } catch (e) { toast((e as Error).message, 'error'); setPaying(false); }
  };
  const waUrl = settings ? waLink(settings.whatsapp, buildOrderWaMessageV2(o)) : '#';

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      {isNew && <div className="sticker bg-pink-soft p-4 text-center font-extrabold animate-popin">Pesanan berhasil dibuat ♡ {o.payment_channel === 'whatsapp' ? 'Kirim detailnya ke WhatsApp admin di bawah ya!' : 'Lanjutkan pembayaran di bawah ya!'}</div>}

      <div className="notebook">
        <div className="notebook-paper p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-plum-soft">Nomor order</p>
              <button onClick={() => copy(o.order_code, 'Nomor order')} className="flex items-center gap-2 font-display text-2xl font-extrabold">{o.order_code} <Copy size={16} className="text-plum-soft" /></button>
              <p className="text-sm text-plum-soft">{o.customer_name} · {o.customer_whatsapp} · {fmtDateTime(o.created_at)}</p>
              <p className="mt-1 flex items-center gap-1 text-sm font-bold">{o.fulfillment === 'delivery' ? <><Bike size={15} /> Delivery</> : <><Store size={15} /> Pickup</>} · {o.payment_channel === 'online' ? 'Bayar online' : 'Order via WhatsApp'}</p>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[11px] font-bold uppercase text-plum-soft">Status pesanan</p>
              <span className={cn('inline-flex rounded-full border-2 border-plum px-3 py-1 text-sm font-black', st.tone)}>{st.label}</span>
              <p className="text-[11px] font-bold uppercase text-plum-soft">Status pembayaran</p>
              {pay && <span className={cn('inline-flex rounded-full border-2 border-plum px-3 py-1 text-sm font-black', PAYMENT_STATUS[pay.status].tone)}>{PAYMENT_STATUS[pay.status].label}</span>}
              <button aria-label="Muat ulang" onClick={() => last4 && load(last4, true)} className="ml-auto flex items-center gap-1 text-[11px] font-bold text-plum-soft"><RefreshCw size={12} /> perbarui</button>
            </div>
          </div>
          {o.status !== 'dibatalkan' ? (
            <ol className="no-scrollbar mt-5 flex gap-1 overflow-x-auto pb-1">
              {flow.filter((s) => o.payment_channel === 'whatsapp' || s !== 'menunggu_konfirmasi').map((s) => {
                const i = flow.indexOf(s);
                return (
                  <li key={s} className="flex min-w-[74px] flex-1 flex-col items-center text-center">
                    <span className={cn('flex h-8 w-8 items-center justify-center rounded-full border-2 border-plum text-xs font-black', i < fi ? 'bg-pink' : i === fi ? 'bg-lav ring-4 ring-pink' : 'bg-cream text-plum-faint')}>{i < fi ? <Check size={15} /> : i + 1}</span>
                    <span className={cn('mt-1 text-[10px] font-extrabold leading-tight', i > fi && 'text-plum-faint')}>{ORDER_STATUS[s as keyof typeof ORDER_STATUS].label}</span>
                  </li>
                );
              })}
            </ol>
          ) : <p className="mt-4 rounded-2xl border-2 border-plum bg-red-50 p-3 text-sm font-bold text-red-700">Pesanan dibatalkan{o.cancel_reason ? `: ${o.cancel_reason}` : ''}.</p>}
        </div>
      </div>

      {/* Aksi pembayaran */}
      {unpaid && o.payment_channel === 'whatsapp' && (
        <section className="sticker space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><MessageCircle /> Order via WhatsApp</h2>
          <p className="hand text-lg">{o.status === 'menunggu_konfirmasi' ? 'Kirim detail pesanan ke admin. Admin akan mengonfirmasi dan memberi instruksi pembayaran.' : 'Pesanan sudah dikonfirmasi admin. Ikuti instruksi pembayaran dari admin di WhatsApp, lalu kirim bukti bayar.'}</p>
          <a href={waUrl} target="_blank" rel="noopener noreferrer" onClick={() => last4 && supabaseBrowser().rpc('customer_mark_wa_sent', { p_code: o.order_code, p_wa_last4: last4 })} className={cn(btn.wa, 'w-full py-4 text-lg')}>
            <MessageCircle size={20} /> {o.wa_sent_at ? 'Buka WhatsApp lagi' : 'Kirim pesanan ke WhatsApp'}
          </a>
          <p className="text-center text-xs text-plum-soft">Pesanan sah setelah pembayaran dikonfirmasi admin. Total estimasi {rupiah(o.total)}.</p>
        </section>
      )}
      {unpaid && o.payment_channel === 'online' && pay && (
        <section className="sticker space-y-3 bg-lav-soft p-5">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><CreditCard /> Pembayaran online</h2>
          <p className="text-3xl font-black text-pink-ink">{rupiah(pay.amount)}</p>
          {backFromPay && pay.status !== 'paid' && <p className="rounded-2xl border-2 border-plum bg-butter p-3 text-sm font-bold">Menunggu konfirmasi dari payment gateway… Status akan berubah otomatis setelah pembayaran terverifikasi.</p>}
          {pay.status === 'failed' && <p className="text-sm font-bold text-red-700">Pembayaran gagal{pay.failure_reason ? ` (${pay.failure_reason})` : ''}. Silakan coba lagi.</p>}
          {pay.status === 'expired' && <p className="text-sm font-bold text-red-700">Tagihan sebelumnya kedaluwarsa. Buat tagihan baru di bawah.</p>}
          {pay.status === 'pending' && pay.expires_at && <p className="text-sm">Bayar sebelum <b>{fmtDateTime(pay.expires_at)}</b>.</p>}
          {o.status === 'menunggu_pembayaran' && (
            <button onClick={payOnline} disabled={paying} className={cn(btn.primary, 'w-full py-4 text-lg')}>
              <CreditCard size={20} /> {paying ? 'Membuka halaman pembayaran…' : pay.status === 'pending' && pay.redirect_url ? 'Lanjutkan pembayaran' : 'Bayar sekarang'}
            </button>
          )}
          <p className="text-xs text-plum-soft">QRIS, virtual account, e-wallet, dll. sesuai yang tersedia. Status lunas hanya diperbarui dari verifikasi server payment gateway.</p>
        </section>
      )}

      {/* Sub-pesanan per outlet */}
      {o.suborders.map((s) => (
        <section key={s.id} className="sticker overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-plum p-4" style={{ background: `${s.brand_color}44` }}>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider">{s.brand_name} · {s.sub_code}</p>
              <p className="flex items-center gap-1 font-display text-lg font-extrabold"><MapPin size={15} /> {s.outlet.name}</p>
              <p className="text-xs">{s.outlet.address}, {s.outlet.city}</p>
            </div>
            {s.queue?.hidden && <p className="max-w-[11rem] rounded-2xl border-2 border-dashed border-plum/50 bg-cream/80 p-2 text-center text-xs font-bold">Nomor antrean muncul setelah pembayaran dikonfirmasi admin</p>}
            {s.queue && !s.queue.hidden && (
              <div className="rounded-2xl border-[2.5px] border-plum bg-cream px-4 py-2 text-center">
                <p className="flex items-center justify-center gap-1 text-[10px] font-black uppercase"><Ticket size={12} /> Antrean</p>
                <p className="font-display text-3xl font-extrabold tabular-nums">{s.queue.queue_number}</p>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-black', QUEUE_STATE[s.queue.status].tone)}>{QUEUE_STATE[s.queue.status].label}</span>
                {s.queue.app_queue_number && (
                  <div className="mt-2 border-t-2 border-dashed border-plum/30 pt-1.5">
                    <p className="text-[10px] font-black uppercase">No. antrean di aplikasi {s.brand_name}</p>
                    <p className="font-display text-2xl font-extrabold tabular-nums" aria-label={`Nomor antrean aplikasi ${s.queue.app_queue_number}`}>{s.queue.app_queue_number}</p>
                  </div>
                )}
              </div>
            )}
          </header>
          <div className="p-4">
            {s.wifi && (
              <div className="mb-3 rounded-2xl border-[2.5px] border-plum bg-lav-soft p-3" role="group" aria-label={`Wi-Fi ${s.outlet.name}`}>
                <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider"><Wifi size={14} /> Wi-Fi outlet</p>
                {s.wifi.ssid && <p className="mt-1 text-sm">Jaringan: <b>{s.wifi.ssid}</b></p>}
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-sm">Password: <b className="font-mono text-base">{s.wifi.password}</b></p>
                  <button type="button" className="chip-ink px-2 py-1 text-xs" onClick={() => navigator.clipboard?.writeText(s.wifi!.password).then(() => toast('Password Wi-Fi disalin')).catch(() => toast('Tidak bisa menyalin, salin manual ya', 'error'))}><Copy size={12} className="mr-1 inline" />Salin</button>
                </div>
                <p className="mt-1 text-[11px] text-plum-soft">Berlaku sampai {fmtDate(s.wifi.valid_until)}. Khusus pemesan, jangan dibagikan.</p>
              </div>
            )}
            {s.queue && !s.queue.hidden && ['waiting', 'confirmed', 'processing'].includes(s.queue.status) && <p className="mb-3 text-sm font-bold">{s.queue.ahead} antrean di depan · estimasi {minutesLabel(s.queue.estimate_minutes)}</p>}
            <ul className="space-y-2">
              {s.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <div><p className="font-extrabold">{it.quantity}× {it.product_name}</p><p className="text-xs text-plum-soft">{it.options_text}</p>{it.notes && <p className="hand text-base">“{it.notes}”</p>}</div>
                  <b className="shrink-0">{rupiah(it.line_total)}</b>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-0.5 border-t-2 border-dashed border-plum/40 pt-2 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{rupiah(s.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Biaya jasa</dt><dd>{rupiah(s.service_fee + s.extra_fee)}</dd></div>
              {s.delivery_fee > 0 && <div className="flex justify-between"><dt>Ongkir{s.eta_minutes ? ` (±${s.eta_minutes} mnt)` : ''}</dt><dd>{rupiah(s.delivery_fee)}</dd></div>}
              {s.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Diskon</dt><dd>−{rupiah(s.discount)}</dd></div>}
              <div className="flex justify-between font-black"><dt>Total sub-pesanan</dt><dd>{rupiah(s.total)}</dd></div>
            </dl>
          </div>
        </section>
      ))}

      <section className="sticker p-5">
        <dl className="space-y-1">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{rupiah(o.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Biaya jasa</dt><dd>{rupiah(o.service_fee + o.extra_fee)}</dd></div>
          <div className="flex justify-between"><dt>Biaya pengiriman</dt><dd>{rupiah(o.delivery_fee)}</dd></div>
          {o.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Diskon {o.promo_code}</dt><dd>−{rupiah(o.discount)}</dd></div>}
          <div className="flex justify-between border-t-2 border-dashed border-plum pt-2 text-xl font-black"><dt>Total</dt><dd>{rupiah(o.total)}</dd></div>
        </dl>
        {o.fulfillment === 'delivery' && o.delivery && (
          <div className="mt-4 rounded-2xl border-2 border-plum/30 p-3 text-sm">
            <p className="font-extrabold">Dikirim ke {o.delivery.recipient_name} ({o.delivery.recipient_whatsapp})</p>
            <p>{o.delivery.address}, {o.delivery.district ? o.delivery.district + ', ' : ''}{o.delivery.city}</p>
            {o.delivery.notes && <p className="hand text-base">{o.delivery.notes}</p>}
          </div>
        )}
        {o.fulfillment === 'pickup' && <p className="mt-3 text-sm"><b>Pickup:</b> {o.pickup_type === 'now' ? 'secepatnya' : fmtDateTime(o.pickup_time)}</p>}
      </section>

      {o.notifications.length > 0 && (
        <section className="sticker p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold"><Bell size={18} /> Notifikasi</h2>
          <ul className="space-y-2">
            {o.notifications.map((n, i) => (
              <li key={i} className="rounded-2xl bg-lav-soft p-3"><p className="font-extrabold">{n.title}</p>{n.body && <p className="text-sm">{n.body}</p>}<p className="text-xs text-plum-soft">{fmtDateTime(n.at)}</p></li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/brand" className={btn.soft}>Pesan lagi</Link>
        {settings && <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noopener noreferrer" className={btn.soft}><MessageCircle size={16} /> Chat admin</a>}
      </div>
    </div>
  );
}
