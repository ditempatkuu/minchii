'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bike, ChevronLeft, Clock, CreditCard, Lock, MapPin, MessageCircle, Store } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useQuote } from '@/lib/useQuote';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, normalizeWa, rupiah } from '@/lib/format';
import { saveLocalOrder } from '@/lib/local-orders';
import type { DeliveryArea, Fulfillment, PayChannel, StoreSettings, StoreStatus } from '@/lib/types';
import { ConfirmDialog, EmptyState, Skeleton, btn, input } from '@/components/ui';
import { PopTitle } from '@/components/Notebook';
import { useToast } from '@/components/Toast';

const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <section className={cn('sticker space-y-4 p-5', className)}>{children}</section>;
const Choice = ({ on, onClick, icon, title, text }: { on: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) => (
  <button type="button" onClick={onClick} aria-pressed={on} className={cn('flex items-start gap-3 rounded-2xl border-[2.5px] p-4 text-left transition', on ? 'border-plum bg-pink shadow-pop' : 'border-plum/30 bg-cream hover:border-plum')}>
    <span className="mt-0.5">{icon}</span><span><span className="block font-extrabold">{title}</span><span className="block text-xs text-plum-soft">{text}</span></span>
  </button>
);

export default function CheckoutPage() {
  const router = useRouter();
  const toast = useToast();
  const { items, ready, promoCode, clear } = useCart();
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [status, setStatus] = useState<StoreStatus | null>(null);
  const [areas, setAreas] = useState<(DeliveryArea & { outlet_id: string })[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [f, setF] = useState<Fulfillment>('pickup');
  const [ch, setCh] = useState<PayChannel>('whatsapp');
  const [name, setName] = useState(''); const [wa, setWa] = useState(''); const [myLoc, setMyLoc] = useState('');
  const [rName, setRName] = useState(''); const [rWa, setRWa] = useState(''); const [addr, setAddr] = useState('');
  const [city, setCity] = useState(''); const [dist, setDist] = useState(''); const [dNotes, setDNotes] = useState('');
  const [ptype, setPtype] = useState<'now' | 'scheduled'>('now'); const [ptime, setPtime] = useState('');
  const [notes, setNotes] = useState(''); const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false); const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false);

  const outletIds = useMemo(() => Array.from(new Set(items.map((i) => i.outlet_id))), [items]);
  useEffect(() => {
    if (!ready) return;
    const sb = supabaseBrowser();
    Promise.all([
      sb.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      sb.rpc('store_status'),
      outletIds.length ? sb.from('shipping_fees').select('outlet_id,city,district,fee,eta_minutes').in('outlet_id', outletIds).eq('is_active', true) : Promise.resolve({ data: [] }),
    ]).then(([s, st, a]) => {
      const set = s.data as StoreSettings;
      setSettings(set); setStatus(st.data as StoreStatus); setAreas((a.data as (DeliveryArea & { outlet_id: string })[]) ?? []);
      setLoaded(true);
    });
    try { const c = JSON.parse(localStorage.getItem('minchii_customer') || '{}'); if (c.name) setName(c.name); if (c.wa) setWa(c.wa); } catch {}
  }, [ready, outletIds]);

  // kota tujuan yang dilayani SEMUA outlet di keranjang
  const cities = useMemo(() => {
    const per = outletIds.map((id) => new Set(areas.filter((a) => a.outlet_id === id).map((a) => a.city)));
    if (!per.length) return [];
    return Array.from(per[0]).filter((c) => per.every((s) => s.has(c))).sort();
  }, [areas, outletIds]);
  const districts = useMemo(() => Array.from(new Set(areas.filter((a) => a.city === city && a.district).map((a) => a.district as string))).sort(), [areas, city]);
  const cityWide = areas.some((a) => a.city === city && !a.district);

  const { quote, loading } = useQuote(items, promoCode, loaded, f, f === 'delivery' ? city : '', f === 'delivery' ? dist : '');

  const waOk = normalizeWa(wa);
  const errors: Record<string, string | null> = {
    name: name.trim().length < 2 ? 'Nama minimal 2 karakter' : null,
    wa: !waOk ? 'Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx)' : null,
    addr: f === 'delivery' && addr.trim().length < 10 ? 'Alamat lengkap minimal 10 karakter' : null,
    city: f === 'delivery' && !city ? 'Pilih kota tujuan' : null,
    rwa: f === 'delivery' && rWa && !normalizeWa(rWa) ? 'Nomor penerima tidak valid' : null,
    ptime: f === 'pickup' && ptype === 'scheduled' && (!ptime || new Date(ptime).getTime() < Date.now() + 15 * 60_000) ? 'Jam pickup minimal 15 menit dari sekarang' : null,
    agree: !agree ? 'Setujui syarat & ketentuan' : null,
  };
  const valid = Object.values(errors).every((e) => !e);

  if (!ready || !loaded) return <div className="mx-auto max-w-3xl space-y-3 px-4 py-8"><Skeleton className="h-12 w-1/2" /><Skeleton className="h-64" /></div>;
  if (items.length === 0) return <EmptyState title="Keranjang kosong" action={<Link href="/brand" className={btn.primary}>Pilih menu</Link>} />;
  const closed = !status?.is_open;
  const outletErrors = quote?.outlets.flatMap((o) => o.errors) ?? [];

  const submit = async () => {
    setBusy(true);
    const { data, error } = await supabaseBrowser().rpc('create_order_v2', {
      p_customer: { name: name.trim(), whatsapp: wa, location: myLoc.trim() || null },
      p_items: items.map((i) => ({ outlet_id: i.outlet_id, product_id: i.product_id, quantity: i.quantity, option_ids: i.option_ids, notes: i.notes })),
      p_fulfillment: f,
      p_delivery: f === 'delivery' ? { recipient_name: rName.trim() || name.trim(), recipient_whatsapp: rWa || wa, address: addr.trim(), city, district: dist || null, notes: dNotes.trim() || null } : null,
      p_pickup: f === 'pickup' ? { type: ptype, time: ptype === 'scheduled' ? new Date(ptime).toISOString() : null } : null,
      p_payment_channel: ch, p_notes: notes.trim() || null, p_promo_code: promoCode || null,
    });
    setBusy(false); setConfirm(false);
    if (error) { toast(errMsg(error), 'error'); return; }
    const res = data as { order_code: string; total: number };
    saveLocalOrder({ code: res.order_code, last4: (waOk ?? '').slice(-4), created_at: new Date().toISOString(), total: res.total });
    try { localStorage.setItem('minchii_customer', JSON.stringify({ name: name.trim(), wa })); } catch {}
    clear();
    router.replace(`/pesanan/${res.order_code}?baru=1`);
  };
  const Err = ({ k }: { k: string }) => (tried && errors[k] ? <p className="mt-1 text-xs font-bold text-red-600">{errors[k]}</p> : null);
  const fld = (k: string) => cn(input, tried && errors[k] && 'border-red-400');

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Link href="/keranjang" className="chip-ink mb-5 inline-flex items-center gap-1 px-3 py-1.5 text-sm"><ChevronLeft size={16} /> Keranjang</Link>
      <PopTitle as="h1" className="text-4xl">Checkout</PopTitle>
      {closed && <p className="sticker mt-3 bg-red-50 p-3 font-bold text-red-700">{status?.message ?? 'Toko sedang tutup.'}</p>}

      <form className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]" noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (valid && quote && !quote.has_errors) setConfirm(true); else toast(outletErrors[0] ?? 'Lengkapi data dulu ya', 'error'); }}>
        <div className="space-y-5">
          <Card>
            <h2 className="font-display text-xl font-extrabold">1. Metode penerimaan</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice on={f === 'pickup'} onClick={() => setF('pickup')} icon={<Store />} title="Pickup" text="Ambil sendiri di outlet" />
              <Choice on={f === 'delivery'} onClick={() => setF('delivery')} icon={<Bike />} title="Delivery" text="Dikirim ke alamatmu (sesuai jangkauan outlet)" />
            </div>
          </Card>

          <Card>
            <h2 className="font-display text-xl font-extrabold">2. Data pemesan</h2>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Nama</span><input className={fld('name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Nama kamu" /><Err k="name" /></label>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Nomor WhatsApp</span><input className={fld('wa')} value={wa} onChange={(e) => setWa(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="0812xxxxxxxx" /><Err k="wa" />
              <span className="mt-1 block text-xs text-plum-soft">4 digit terakhir dipakai untuk melacak pesanan.</span></label>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Lokasi kamu sekarang <span className="font-bold text-plum-soft">(opsional)</span></span>
              <input className={input} value={myLoc} onChange={(e) => setMyLoc(e.target.value)} maxLength={100} placeholder="Misal: Bogor" />
              <span className="mt-1 block text-xs text-plum-soft">Berbeda dengan lokasi outlet & alamat tujuan.</span></label>
          </Card>

          {f === 'delivery' ? (
            <Card>
              <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><MapPin size={20} /> 3. Alamat tujuan pengiriman</h2>
              {cities.length === 0 && <p className="rounded-2xl border-2 border-plum bg-red-50 p-3 text-sm font-bold text-red-700">Outlet di keranjangmu belum punya area pengiriman yang sama. Pilih pickup, atau pesan dari outlet yang melayani delivery ke kotamu.</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="mb-1 block text-sm font-extrabold">Nama penerima</span><input className={input} value={rName} onChange={(e) => setRName(e.target.value)} placeholder={name || 'Sama dengan pemesan'} /></label>
                <label className="block"><span className="mb-1 block text-sm font-extrabold">WhatsApp penerima</span><input className={fld('rwa')} value={rWa} onChange={(e) => setRWa(e.target.value)} inputMode="tel" placeholder={wa || 'Sama dengan pemesan'} /><Err k="rwa" /></label>
                <label className="block"><span className="mb-1 block text-sm font-extrabold">Kota / kabupaten</span>
                  <select className={fld('city')} value={city} onChange={(e) => { setCity(e.target.value); setDist(''); }}>
                    <option value="">Pilih kota tujuan</option>{cities.map((c) => <option key={c}>{c}</option>)}
                  </select><Err k="city" /></label>
                <label className="block"><span className="mb-1 block text-sm font-extrabold">Kecamatan</span>
                  {districts.length > 0 && !cityWide ? (
                    <select className={input} value={dist} onChange={(e) => setDist(e.target.value)}><option value="">Pilih kecamatan</option>{districts.map((d) => <option key={d}>{d}</option>)}</select>
                  ) : <input className={input} value={dist} onChange={(e) => setDist(e.target.value)} placeholder="Kecamatan" />}
                </label>
              </div>
              <label className="block"><span className="mb-1 block text-sm font-extrabold">Alamat lengkap</span><textarea className={fld('addr')} rows={2} value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Jalan, nomor rumah, RT/RW, patokan" /><Err k="addr" /></label>
              <label className="block"><span className="mb-1 block text-sm font-extrabold">Catatan pengiriman <span className="font-bold text-plum-soft">(opsional)</span></span><input className={input} value={dNotes} onChange={(e) => setDNotes(e.target.value)} placeholder="Pagar hijau, titip satpam…" /></label>
              {quote && city && quote.outlets.map((o) => (
                <p key={o.outlet_id} className="text-sm">{o.outlet_name}: {o.errors.length ? <b className="text-red-700">{o.errors.join(', ')}</b> : <b>ongkir {rupiah(o.delivery_fee)}{o.eta_minutes ? ` · ±${o.eta_minutes} mnt` : ''}</b>}</p>
              ))}
            </Card>
          ) : (
            <Card>
              <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><Clock size={20} /> 3. Waktu pengambilan</h2>
              <div className="grid grid-cols-2 gap-3">
                <Choice on={ptype === 'now'} onClick={() => setPtype('now')} icon={<Clock />} title="Sekarang" text="Secepatnya" />
                <Choice on={ptype === 'scheduled'} onClick={() => { setPtype('scheduled'); if (!ptime) setPtime(toLocalInput(new Date(Date.now() + 3600_000))); }} icon={<Clock />} title="Jadwalkan" text="Pilih jam" />
              </div>
              {ptype === 'scheduled' && <label className="block"><span className="mb-1 block text-sm font-extrabold">Jam pengambilan</span><input type="datetime-local" className={fld('ptime')} value={ptime} onChange={(e) => setPtime(e.target.value)} min={toLocalInput(new Date(Date.now() + 15 * 60_000))} max={toLocalInput(new Date(Date.now() + 3 * 86400_000))} /><Err k="ptime" /></label>}
              {quote?.outlets.map((o) => <p key={o.outlet_id} className="flex gap-1 text-sm"><MapPin size={15} className="mt-0.5 shrink-0" /> <b>{o.outlet_name}</b>, {o.city}</p>)}
            </Card>
          )}

          <Card>
            <h2 className="font-display text-xl font-extrabold">4. Pembayaran</h2>
            <div className="flex items-start gap-3 rounded-2xl border-[2.5px] border-plum bg-pink-soft p-4">
              <MessageCircle className="mt-0.5 shrink-0" />
              <div className="text-sm"><p className="font-extrabold">Bayar lewat WhatsApp</p><p className="text-plum-soft">Pesanan dikirim ke WhatsApp admin. Admin mengonfirmasi, memberi instruksi pembayaran, lalu memesankan ke aplikasi outlet. Nomor antrean muncul setelah pembayaran dikonfirmasi.</p></div>
            </div>
            <label className="block"><span className="mb-1 block text-sm font-extrabold">Catatan pesanan <span className="font-bold text-plum-soft">(opsional)</span></span><textarea className={input} rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          </Card>
        </div>

        <aside className="notebook h-fit lg:sticky lg:top-20">
          <div className="notebook-paper space-y-4 p-5">
            <h2 className="font-display text-xl font-extrabold">Ringkasan</h2>
            {quote?.outlets.map((o, i) => (
              <div key={o.outlet_id} className="rounded-2xl border-2 border-plum/30 p-3 text-sm">
                <p className="font-extrabold">Sub-pesanan {i + 1} · {o.brand_name}</p>
                <p className="text-xs text-plum-soft">{o.outlet_name}</p>
                {o.lines.map((l) => <p key={l.idx} className="mt-1 flex justify-between gap-2"><span>{l.quantity}× {l.product_name}</span><b>{rupiah(l.line_total)}</b></p>)}
              </div>
            ))}
            <dl className={cn('space-y-1.5', loading && 'opacity-60')}>
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-bold">{rupiah(quote?.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Biaya jasa</dt><dd className="font-bold">{rupiah(quote?.service_fee)}</dd></div>
              {!!quote?.extra_fee && <div className="flex justify-between"><dt>Biaya tambahan</dt><dd className="font-bold">{rupiah(quote.extra_fee)}</dd></div>}
              <div className="flex justify-between"><dt>Biaya pengiriman</dt><dd className="font-bold">{f === 'pickup' ? 'Rp0' : quote?.needs_address ? 'pilih kota' : rupiah(quote?.delivery_fee)}</dd></div>
              {!!quote?.discount && <div className="flex justify-between text-emerald-700"><dt>Diskon {quote.promo?.code}</dt><dd className="font-bold">−{rupiah(quote.discount)}</dd></div>}
              <div className="flex justify-between border-t-2 border-dashed border-plum pt-2 text-xl font-black"><dt>Total</dt><dd>{rupiah(quote?.total)}</dd></div>
            </dl>
            {outletErrors.length > 0 && <ul className="rounded-2xl border-2 border-plum bg-red-50 p-3 text-xs font-bold text-red-700">{outletErrors.map((e) => <li key={e}>• {e}</li>)}</ul>}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-pink-deep" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>Saya setuju dengan <Link href="/faq#syarat" target="_blank" className="font-bold underline">syarat & ketentuan</Link>.</span></label>
            <Err k="agree" />
            <button type="submit" disabled={closed || !quote} className={cn(btn.primary, 'w-full py-4 text-lg')}><Lock size={18} /> {closed ? 'Toko sedang tutup' : ch === 'online' ? 'Buat pesanan & bayar' : 'Buat pesanan'}</button>
          </div>
        </aside>
      </form>

      <ConfirmDialog open={confirm} busy={busy} title="Buat pesanan?" confirmLabel="Ya, buat pesanan" onClose={() => setConfirm(false)} onConfirm={submit}>
        <div className="space-y-1 rounded-2xl border-2 border-plum bg-white p-3 text-sm">
          <p><b>{name}</b> · {wa}</p>
          <p>{f === 'delivery' ? `Delivery ke ${addr}, ${dist ? dist + ', ' : ''}${city}` : `Pickup ${ptype === 'now' ? 'sekarang' : new Date(ptime).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`}</p>
          <p>{ch === 'online' ? 'Bayar online' : 'Order via WhatsApp'} · {quote?.outlets.length} sub-pesanan</p>
          <p className="text-lg font-black">Total {rupiah(quote?.total)}</p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
