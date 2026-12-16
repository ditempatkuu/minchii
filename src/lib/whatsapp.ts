import { fmtDateTime, rupiah } from './format';
import type { OrderView } from './types';

export const DEFAULT_WA_TEMPLATE = `Halo minchii! coffe ♡

Aku mau konfirmasi pesanan:

Order ID: {order_id}
Nama: {nama}
Pesanan:
{pesanan}
Total: {total}
Pickup: {pickup}
Lokasi: {lokasi}

Aku sudah melakukan pembayaran melalui QRIS.

Berikut bukti pembayarannya. Terima kasih!`;

export function orderLinesText(order: OrderView): string {
  return order.items
    .map((it) => {
      const opt = it.options_text ? ` (${it.options_text})` : '';
      const note = it.notes ? ` — catatan: ${it.notes}` : '';
      return `• [${it.brand_name}] ${it.product_name}${opt} x${it.quantity} = ${rupiah(it.line_total)}${note}`;
    })
    .join('\n');
}

export function pickupText(order: OrderView): string {
  const when = order.pickup_type === 'now' ? 'Sekarang (secepatnya)' : fmtDateTime(order.pickup_time);
  return `${when} · ${order.pickup_method}`;
}

/** Isi placeholder template pesan WhatsApp dari data pesanan. */
export function buildWaMessage(template: string | null | undefined, order: OrderView): string {
  const tpl = template && template.trim() ? template : DEFAULT_WA_TEMPLATE;
  const queues = order.queues.length ? order.queues.map((q) => `${q.brand_name}: ${q.queue_code}`).join(', ') : '-';
  const map: Record<string, string> = {
    order_id: order.order_code,
    nama: order.customer_name,
    pesanan: orderLinesText(order),
    brand: Array.from(new Set(order.items.map((i) => i.brand_name))).join(', '),
    subtotal: rupiah(order.subtotal),
    diskon: rupiah(order.discount),
    total: rupiah(order.total),
    pickup: pickupText(order),
    lokasi: order.pickup_location ? `${order.pickup_location.name} — ${order.pickup_location.address}` : '-',
    pembayaran: `QRIS · ${rupiah(order.total)}`,
    catatan: order.notes ?? '-',
    antrean: queues,
  };
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in map ? map[k] : m));
}

export const waLink = (number: string, text: string) =>
  `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

import type { OrderViewV2 } from './types';
/** Pesan WhatsApp order v2 (brand, outlet, menu, customisasi, metode, biaya, total estimasi). */
export function buildOrderWaMessageV2(o: OrderViewV2): string {
  const subs = o.suborders.map((s) => {
    const items = s.items.map((i) => `  • ${i.quantity}× ${i.product_name}${i.options_text ? ` (${i.options_text})` : ''} = ${rupiah(i.line_total)}${i.notes ? `\n    catatan: ${i.notes}` : ''}`).join('\n');
    return `*${s.brand_name}* — ${s.outlet.name}, ${s.outlet.city}${s.queue ? ` (antrean ${s.queue.queue_number})` : ''}\nSub-pesanan: ${s.sub_code}\n${items}`;
  }).join('\n\n');
  const recv = o.fulfillment === 'delivery' && o.delivery
    ? `Delivery ke: ${o.delivery.recipient_name}, ${o.delivery.address}, ${o.delivery.district ? o.delivery.district + ', ' : ''}${o.delivery.city}${o.delivery.notes ? ` (${o.delivery.notes})` : ''}`
    : `Pickup di outlet · ${o.pickup_type === 'now' ? 'secepatnya' : fmtDateTime(o.pickup_time)}`;
  return [
    'Halo MINCHII ♡', '', 'Aku mau order:', '',
    `Nomor order: ${o.order_code}`, `Nama: ${o.customer_name}`, `Brand: ${Array.from(new Set(o.suborders.map((s) => s.brand_name))).join(', ')}`, '',
    subs, '',
    `Metode: ${o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}`, recv, '',
    `Subtotal: ${rupiah(o.subtotal)}`, `Biaya jasa: ${rupiah(o.service_fee + o.extra_fee)}`, `Biaya pengiriman: ${rupiah(o.delivery_fee)}`,
    ...(o.discount ? [`Diskon${o.promo_code ? ' ' + o.promo_code : ''}: -${rupiah(o.discount)}`] : []),
    `*Total estimasi: ${rupiah(o.total)}*`, ...(o.notes ? ['', `Catatan: ${o.notes}`] : []), '',
    'Mohon konfirmasi & info pembayarannya ya. Terima kasih!',
  ].join('\n');
}
