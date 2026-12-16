'use client';
import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, MapPin, Pencil, Tag, Trash2 } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useQuote } from '@/lib/useQuote';
import { cn, rupiah, errMsg } from '@/lib/format';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { CartItemV2, ProductDetailV2 } from '@/lib/types';
import { ProductImage } from '@/components/DrinkArt';
import { ConfirmDialog, EmptyState, Modal, QtyStepper, Skeleton, btn, input } from '@/components/ui';
import { ProductConfigurator } from '@/components/ProductConfigurator';
import { PopTitle } from '@/components/Notebook';
import { useToast } from '@/components/Toast';

export default function CartPage() {
  const { items, ready, setQty, remove, promoCode, setPromoCode, clear } = useCart();
  const { quote, loading, error } = useQuote(items, promoCode, ready, 'pickup');
  const [promoInput, setPromoInput] = useState(promoCode);
  const [editing, setEditing] = useState<{ item: CartItemV2; detail: ProductDetailV2 } | null>(null);
  const [toRemove, setToRemove] = useState<CartItemV2 | null>(null);
  const [askClear, setAskClear] = useState(false);
  const toast = useToast();

  if (!ready) return <div className="mx-auto max-w-3xl space-y-3 px-4 py-8">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (items.length === 0) return <EmptyState title="Keranjang masih kosong" text="Yuk pilih brand & outlet dulu ♡" action={<Link href="/brand" className={btn.primary}>Pilih brand</Link>} />;

  // kelompokkan per outlet = sub-pesanan
  const groups = items.reduce<Record<string, { name: string; city: string; brand: string; color: string; rows: { it: CartItemV2; idx: number }[] }>>((acc, it, idx) => {
    (acc[it.outlet_id] ??= { name: it.outlet_name, city: it.outlet_city, brand: it.brand_name, color: it.brand_color, rows: [] }).rows.push({ it, idx });
    return acc;
  }, {});
  const qOutlet = (id: string) => quote?.outlets.find((o) => o.outlet_id === id);

  const openEdit = async (item: CartItemV2) => {
    const { data, error } = await supabaseBrowser().rpc('get_product_detail_v2', { p_product_id: item.product_id, p_outlet_id: item.outlet_id });
    if (error || !data) { toast(error ? errMsg(error) : 'Menu sudah tidak tersedia di outlet ini', 'error'); return; }
    setEditing({ item, detail: data as ProductDetailV2 });
  };
  const applyPromo = () => setPromoCode(promoInput.trim().toUpperCase());

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <PopTitle as="h1" className="text-4xl">Keranjang</PopTitle>
        <button className={btn.ghost} onClick={() => setAskClear(true)}><Trash2 size={16} /> Kosongkan</button>
      </div>
      {Object.keys(groups).length > 1 && (
        <p className="sticker mb-4 bg-butter/70 p-3 text-sm font-bold">Keranjangmu berisi {Object.keys(groups).length} outlet → otomatis dipisah menjadi {Object.keys(groups).length} sub-pesanan (masing-masing punya nomor antrean sendiri).</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {Object.entries(groups).map(([oid, g], gi) => {
            const qo = qOutlet(oid);
            return (
              <section key={oid} className="sticker overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-plum px-4 py-3" style={{ background: `${g.color}44` }}>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider">Sub-pesanan {gi + 1} · {g.brand}</p>
                    <p className="flex items-center gap-1 font-display text-lg font-extrabold"><MapPin size={15} /> {g.name}, {g.city}</p>
                  </div>
                  <span className="font-black">{rupiah(qo?.subtotal ?? g.rows.reduce((s, r) => s + r.it.est_unit_price * r.it.quantity, 0))}</span>
                </header>
                <ul className="divide-y-2 divide-dashed divide-plum/20">
                  {g.rows.map(({ it, idx }) => {
                    const line = quote?.lines[idx];
                    return (
                      <li key={it.key} className="flex gap-3 p-4">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-plum"><ProductImage src={it.image_url} color={it.art_color} alt={it.name} /></div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-extrabold leading-tight">{it.name}</p>
                            <button aria-label={`Hapus ${it.name}`} onClick={() => setToRemove(it)} className="rounded-full p-1 text-plum-soft hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                          </div>
                          <p className="text-xs text-plum-soft">{line?.options_text || it.option_labels.join(', ')}</p>
                          {it.notes && <p className="hand text-base text-plum-soft">“{it.notes}”</p>}
                          {line?.error && <p className="mt-1 flex items-center gap-1 text-xs font-bold text-red-600"><AlertTriangle size={13} /> {line.error}</p>}
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <QtyStepper size="sm" value={it.quantity} onChange={(n) => setQty(it.key, n)} />
                              <button onClick={() => openEdit(it)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold hover:bg-lav-soft"><Pencil size={13} /> Ubah</button>
                            </div>
                            <span className="font-black text-pink-ink">{rupiah(line ? line.line_total : it.est_unit_price * it.quantity)}</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {qo?.errors.map((e) => <p key={e} className="border-t-2 border-plum bg-red-50 px-4 py-2 text-xs font-bold text-red-700">{e}</p>)}
              </section>
            );
          })}
        </div>

        <aside className="notebook h-fit lg:sticky lg:top-20">
          <div className="notebook-paper space-y-4 p-5">
            <div>
              <label htmlFor="promo" className="mb-2 flex items-center gap-1 font-black"><Tag size={16} /> Kode promo</label>
              <div className="flex gap-2">
                <input id="promo" className={cn(input, 'uppercase')} placeholder="KODEPROMO" value={promoInput} maxLength={20}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && applyPromo()} />
                <button className={btn.soft} onClick={applyPromo}>Pakai</button>
              </div>
              {promoCode && quote?.promo_error && <p className="mt-1 text-xs font-bold text-red-600">{quote.promo_error}</p>}
              {quote?.promo && <p className="mt-1 text-xs font-bold text-emerald-700">✓ {quote.promo.title}</p>}
              {promoCode && <button className="mt-1 text-xs font-bold underline" onClick={() => { setPromoCode(''); setPromoInput(''); }}>Hapus kode</button>}
            </div>
            <dl className="space-y-1.5">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-bold">{quote ? rupiah(quote.subtotal) : '…'}</dd></div>
              <div className="flex justify-between"><dt>Biaya jasa</dt><dd className="font-bold">{quote ? rupiah(quote.service_fee + quote.extra_fee) : '…'}</dd></div>
              <div className="flex justify-between text-plum-soft"><dt>Biaya pengiriman</dt><dd className="text-xs font-bold">dihitung saat checkout (delivery)</dd></div>
              {!!quote?.discount && <div className="flex justify-between text-emerald-700"><dt>Diskon</dt><dd className="font-bold">−{rupiah(quote.discount)}</dd></div>}
              <div className="flex justify-between border-t-2 border-dashed border-plum pt-2 text-lg font-black"><dt>Total (pickup)</dt><dd className={cn(loading && 'opacity-50')}>{quote ? rupiah(quote.total) : '…'}</dd></div>
            </dl>
            {error && <p className="text-sm font-bold text-red-600">{error}</p>}
            {quote?.lines.some((l) => l.error) ? (
              <button disabled className={cn(btn.primary, 'w-full py-4')}>Perbaiki item bertanda merah</button>
            ) : (
              <Link href="/checkout" aria-disabled={!quote} className={cn(btn.primary, 'w-full py-4 text-lg', !quote && 'pointer-events-none opacity-50')}>Lanjut checkout</Link>
            )}
          </div>
        </aside>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `Ubah ${editing.item.name}` : ''}>
        {editing && <ProductConfigurator compact detail={editing.detail} editing={editing.item} onDone={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog open={!!toRemove} title="Hapus item?" text={toRemove ? `${toRemove.name} akan dihapus dari keranjang.` : ''} danger confirmLabel="Hapus"
        onClose={() => setToRemove(null)} onConfirm={() => { if (toRemove) remove(toRemove.key); setToRemove(null); toast('Item dihapus', 'info'); }} />
      <ConfirmDialog open={askClear} title="Kosongkan keranjang?" text="Semua item akan dihapus." danger confirmLabel="Kosongkan"
        onClose={() => setAskClear(false)} onConfirm={() => { clear(); setAskClear(false); }} />
    </div>
  );
}
