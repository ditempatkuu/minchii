'use client';
import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from './supabase/client';
import type { CartItemV2, Fulfillment, QuoteV2 } from './types';
import { errMsg } from './format';

/** Harga final (per outlet, biaya jasa, ongkir, promo) dihitung di database — sama persis dengan checkout. */
export function useQuote(items: CartItemV2[], promoCode: string, enabled = true, fulfillment: Fulfillment = 'pickup', city = '', district = '') {
  const [quote, setQuote] = useState<QuoteV2 | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const payload = JSON.stringify(items.map((i) => ({ outlet_id: i.outlet_id, product_id: i.product_id, quantity: i.quantity, option_ids: i.option_ids, notes: i.notes })));

  useEffect(() => {
    if (!enabled) return;
    if (items.length === 0) { setQuote(null); setError(null); return; }
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const { data, error } = await supabaseBrowser().rpc('quote_v2', {
        p_items: JSON.parse(payload), p_fulfillment: fulfillment, p_city: city || null, p_district: district || null, p_promo_code: promoCode.trim() || null,
      });
      if (my !== seq.current) return;
      setLoading(false);
      if (error) { setError(errMsg(error)); return; }
      setError(null);
      setQuote(data as QuoteV2);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload, promoCode, enabled, fulfillment, city, district]);

  return { quote, loading, error };
}
