'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { cn, rupiah, strikePrice } from '@/lib/format';
import type { CartItemV2 as CartItem, ProductDetailV2 } from '@/lib/types';
import { ProductImage } from './DrinkArt';
import { QtyStepper, SampleBadge, btn, input } from './ui';
import { useToast } from './Toast';

function defaults(detail: ProductDetailV2): Record<string, string[]> {
  const sel: Record<string, string[]> = {};
  for (const g of detail.groups) {
    const d = g.options.filter((o) => o.is_default).map((o) => o.id);
    sel[g.id] = g.selection === 'single' ? (d.length ? [d[0]] : g.is_required && g.options[0] ? [g.options[0].id] : []) : d;
  }
  return sel;
}

/** Form pemilihan varian dinamis (dipakai halaman detail & edit item di keranjang). */
export function ProductConfigurator({ detail, editing, onDone, compact = false }: {
  detail: ProductDetailV2; editing?: CartItem; onDone?: () => void; compact?: boolean;
}) {
  const { add, replace } = useCart();
  const toast = useToast();
  const router = useRouter();
  const { product: p, brand: b, groups, outlet } = detail;
  const basePrice = detail.price;
  const beforePrice = strikePrice(basePrice, detail.reference_price);
  const [sel, setSel] = useState<Record<string, string[]>>(() => {
    if (!editing) return defaults(detail);
    const s: Record<string, string[]> = {};
    for (const g of groups) s[g.id] = g.options.filter((o) => editing.option_ids.includes(o.id)).map((o) => o.id);
    return s;
  });
  const [qty, setQty] = useState(editing?.quantity ?? 1);
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [tried, setTried] = useState(false);

  const chosen = useMemo(() => groups.flatMap((g) => g.options.filter((o) => sel[g.id]?.includes(o.id)).map((o) => ({ g, o }))), [groups, sel]);
  const unit = basePrice + chosen.reduce((s, c) => s + c.o.price_delta, 0);
  const missing = groups.filter((g) => g.is_required && !(sel[g.id]?.length));
  const unavailable = !b.is_available || outlet.queue_paused || !detail.available;

  const toggle = (gid: string, oid: string, single: boolean, max: number | null) => {
    setSel((s) => {
      const cur = s[gid] ?? [];
      if (single) return { ...s, [gid]: [oid] };
      if (cur.includes(oid)) return { ...s, [gid]: cur.filter((x) => x !== oid) };
      if (max && cur.length >= max) { toast(`Maksimal ${max} pilihan`, 'info'); return s; }
      return { ...s, [gid]: [...cur, oid] };
    });
  };

  const submit = () => {
    setTried(true);
    if (missing.length) { toast(`Pilih ${missing[0].name} dulu ya`, 'error'); return; }
    const item: Omit<CartItem, 'key'> = {
      outlet_id: outlet.id, outlet_name: outlet.name, outlet_city: outlet.city,
      product_id: p.id, brand_id: b.id, brand_name: b.name, brand_slug: b.slug, brand_color: b.color,
      name: p.name, image_url: p.image_url, art_color: p.art_color,
      option_ids: chosen.map((c) => c.o.id), option_labels: chosen.map((c) => `${c.g.name}: ${c.o.label}`),
      est_unit_price: unit, quantity: qty, notes: notes.trim().slice(0, 140),
    };
    if (editing) { replace(editing.key, item); toast('Pesanan diperbarui'); }
    else { add(item); toast(`${p.name} masuk keranjang ♡`); }
    onDone?.();
  };

  return (
    <div className={cn(!compact && 'grid gap-6 md:grid-cols-2')}>
      {!compact && (
        <div className="sticker overflow-hidden">
          <div className="aspect-square"><ProductImage src={p.image_url} color={p.art_color} alt={p.name} /></div>
        </div>
      )}
      <div>
        {!compact && (
          <>
            <p className="text-sm font-extrabold uppercase tracking-wider" style={{ color: b.color }}>{b.name}</p>
            <h1 className="title-pop text-4xl">{p.name}</h1>
            <div className="mt-1 flex items-center gap-2">
              {beforePrice && <s className="text-lg font-bold text-plum-soft" aria-label={`Harga asli ${rupiah(beforePrice)}`}>{rupiah(beforePrice)}</s>}
              <span className="text-2xl font-black text-pink-ink">{rupiah(basePrice)}</span>
              {beforePrice && <span className="rounded-full border-2 border-plum bg-butter px-2 py-0.5 text-xs font-black">Promo</span>}
              {p.is_sample && <SampleBadge />}
            </div>
            <p className="mt-1 inline-flex rounded-full border-2 border-plum bg-lav-soft px-3 py-1 text-xs font-bold">Outlet: {outlet.name}, {outlet.city}</p>
            {p.description && <p className="hand mt-2 text-lg text-plum-soft">{p.description}</p>}
          </>
        )}

        <div className="mt-5 space-y-5">
          {groups.map((g) => {
            const err = tried && g.is_required && !(sel[g.id]?.length);
            return (
              <fieldset key={g.id}>
                <legend className="mb-2 flex w-full items-center justify-between font-black text-plum">
                  <span>{g.name}</span>
                  <span className={cn('text-xs font-bold', err ? 'text-red-600' : 'text-plum-soft')}>
                    {g.is_required ? 'Wajib' : g.selection === 'multi' ? `Opsional, boleh lebih dari satu${g.max_select ? ` (maks ${g.max_select})` : ''}` : 'Opsional'}
                  </span>
                </legend>
                {g.selection === 'multi' ? (
                  <ul className="overflow-hidden rounded-2xl border-2 border-plum/30 bg-cream">
                    {g.options.map((o) => {
                      const on = !!sel[g.id]?.includes(o.id);
                      return (
                        <li key={o.id} className="border-b border-plum/15 last:border-b-0">
                          <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(g.id, o.id, false, g.max_select)}
                            className={cn('flex w-full items-center gap-3 px-3 py-3 text-left transition', on && 'bg-pink-soft')}>
                            <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-plum', on ? 'bg-pink' : 'bg-cream')}>{on && <Check size={15} />}</span>
                            <span className="flex-1 font-bold leading-tight">{o.label}</span>
                            {o.price_delta !== 0 && <span className="shrink-0 font-black">{o.price_delta > 0 ? '+' : '−'}{rupiah(Math.abs(o.price_delta))}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(g.options.length, 3)}, minmax(0, 1fr))` }}>
                    {g.options.map((o) => {
                      const on = !!sel[g.id]?.includes(o.id);
                      return (
                        <button key={o.id} type="button" aria-pressed={on} onClick={() => toggle(g.id, o.id, true, g.max_select)}
                          className={cn('flex min-h-[48px] flex-col items-center justify-center rounded-2xl px-3 py-2 text-center text-sm font-extrabold leading-tight ring-2 transition',
                            on ? 'bg-pink text-plum ring-plum shadow-pop' : 'bg-cream text-plum ring-plum/30 hover:ring-plum')}>
                          {o.label}
                          {o.price_delta !== 0 && <span className="text-xs font-bold opacity-70">{o.price_delta > 0 ? '+' : '−'}{rupiah(Math.abs(o.price_delta))}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            );
          })}

          <label className="block">
            <span className="mb-2 block font-black text-plum">Catatan <span className="text-xs font-bold text-plum-soft">(opsional)</span></span>
            <textarea className={input} rows={2} maxLength={140} placeholder="Contoh: es dipisah, tanpa sedotan…" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>

          <div className="flex items-center justify-between">
            <span className="font-black text-plum">Jumlah</span>
            <QtyStepper value={qty} onChange={setQty} />
          </div>
        </div>

        <div className={cn('mt-6 flex gap-3', !compact && 'sticky bottom-[72px] z-20 md:static')}>
          <button type="button" onClick={() => (onDone ? onDone() : router.back())} className={cn(btn.soft, 'shrink-0 px-6 py-4 text-lg')}>Batal</button>
          <button onClick={submit} disabled={unavailable} className={cn(btn.primary, 'flex-1 py-4 text-lg')}>
            {unavailable ? (!detail.available ? 'Menu ini habis di outlet ini' : `${b.name} / outlet sedang tidak menerima pesanan`) : `${editing ? 'Simpan' : 'Tambah'} · ${rupiah(unit * qty)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
