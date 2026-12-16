'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { CartItemV2 as CartItem } from './types';

// v2: setiap item terikat ke outlet (keranjang lama tanpa outlet tidak dipakai lagi)
const KEY = 'minchii_cart_v2';

interface CartCtx {
  items: CartItem[];
  ready: boolean;
  count: number;
  estTotal: number;
  promoCode: string;
  setPromoCode: (c: string) => void;
  add: (item: Omit<CartItem, 'key'>) => void;
  replace: (key: string, item: Omit<CartItem, 'key'>) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}

const Ctx = createContext<CartCtx | null>(null);

export const itemKey = (i: Pick<CartItem, 'outlet_id' | 'product_id' | 'option_ids' | 'notes'>) =>
  [i.outlet_id, i.product_id, [...i.option_ids].sort().join('.'), i.notes.trim().toLowerCase()].join('|');

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (Array.isArray(raw.items)) setItems(raw.items);
      if (typeof raw.promoCode === 'string') setPromoCode(raw.promoCode);
    } catch { /* abaikan */ }
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      try {
        const raw = JSON.parse(e.newValue || '{}');
        setItems(Array.isArray(raw.items) ? raw.items : []);
        setPromoCode(raw.promoCode ?? '');
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify({ items, promoCode })); } catch {}
  }, [items, promoCode, ready]);

  const add = useCallback((it: Omit<CartItem, 'key'>) => {
    const key = itemKey(it);
    setItems((prev) => {
      const ex = prev.find((p) => p.key === key);
      if (ex) return prev.map((p) => (p.key === key ? { ...p, quantity: Math.min(20, p.quantity + it.quantity) } : p));
      return [...prev, { ...it, key }];
    });
  }, []);

  const replace = useCallback((oldKey: string, it: Omit<CartItem, 'key'>) => {
    const key = itemKey(it);
    setItems((prev) => {
      const without = prev.filter((p) => p.key !== oldKey);
      const ex = without.find((p) => p.key === key);
      if (ex) return without.map((p) => (p.key === key ? { ...p, quantity: Math.min(20, p.quantity + it.quantity) } : p));
      const idx = prev.findIndex((p) => p.key === oldKey);
      const next = [...without];
      next.splice(idx < 0 ? next.length : idx, 0, { ...it, key });
      return next;
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((prev) => prev.map((p) => (p.key === key ? { ...p, quantity: Math.max(1, Math.min(20, qty)) } : p)));
  }, []);
  const remove = useCallback((key: string) => setItems((prev) => prev.filter((p) => p.key !== key)), []);
  const clear = useCallback(() => { setItems([]); setPromoCode(''); }, []);

  const value = useMemo<CartCtx>(() => ({
    items, ready, promoCode, setPromoCode, add, replace, setQty, remove, clear,
    count: items.reduce((s, i) => s + i.quantity, 0),
    estTotal: items.reduce((s, i) => s + i.est_unit_price * i.quantity, 0),
  }), [items, ready, promoCode, add, replace, setQty, remove, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart harus di dalam CartProvider');
  return c;
}
