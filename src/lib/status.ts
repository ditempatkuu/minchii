import type { OrderStatus, PaymentStatus, QueueStatus } from './types';

export const ORDER_STATUS: Record<OrderStatus | 'menunggu_konfirmasi' | 'sedang_dikirim', { label: string; tone: string; emoji: string }> = {
  menunggu_konfirmasi: { label: 'Menunggu Konfirmasi', tone: 'bg-butter text-plum', emoji: '📝' },
  sedang_dikirim: { label: 'Sedang Dikirim', tone: 'bg-lav text-plum', emoji: '🛵' },
  menunggu_pembayaran: { label: 'Menunggu Pembayaran', tone: 'bg-butter text-plum', emoji: '💳' },
  menunggu_verifikasi: { label: 'Menunggu Verifikasi', tone: 'bg-butter-deep/60 text-plum', emoji: '🔎' },
  pembayaran_dikonfirmasi: { label: 'Pembayaran Dikonfirmasi', tone: 'bg-lav-soft text-plum', emoji: '✅' },
  pesanan_diterima: { label: 'Pesanan Diterima', tone: 'bg-lav text-plum', emoji: '📝' },
  sedang_diproses: { label: 'Sedang Diproses', tone: 'bg-pink-soft text-pink-ink', emoji: '🧋' },
  siap_diambil: { label: 'Siap Diambil', tone: 'bg-emerald-100 text-emerald-800', emoji: '🛍️' },
  selesai: { label: 'Selesai', tone: 'bg-emerald-50 text-emerald-700', emoji: '💖' },
  dibatalkan: { label: 'Dibatalkan', tone: 'bg-red-50 text-red-700', emoji: '✖️' },
};

export const ORDER_FLOW: OrderStatus[] = [
  'menunggu_pembayaran',
  'menunggu_verifikasi',
  'pembayaran_dikonfirmasi',
  'pesanan_diterima',
  'sedang_diproses',
  'siap_diambil',
  'selesai',
];

export const PAYMENT_STATUS: Record<PaymentStatus | 'pending' | 'failed' | 'expired' | 'cancelled', { label: string; tone: string }> = {
  pending: { label: 'Menunggu pembayaran', tone: 'bg-butter text-plum' },
  failed: { label: 'Gagal', tone: 'bg-red-50 text-red-700' },
  expired: { label: 'Kedaluwarsa', tone: 'bg-slate-100 text-slate-700' },
  cancelled: { label: 'Dibatalkan', tone: 'bg-slate-100 text-slate-700' },
  unpaid: { label: 'Belum dibayar', tone: 'bg-butter text-plum' },
  waiting_verification: { label: 'Menunggu verifikasi', tone: 'bg-butter-deep/60 text-plum' },
  paid: { label: 'Lunas (diverifikasi admin)', tone: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Ditolak', tone: 'bg-red-50 text-red-700' },
  refunded: { label: 'Dikembalikan', tone: 'bg-slate-100 text-slate-700' },
};

export const QUEUE_STATUS: Record<QueueStatus, { label: string; tone: string }> = {
  waiting: { label: 'Menunggu', tone: 'bg-lav-soft text-plum' },
  called: { label: 'Dipanggil', tone: 'bg-butter text-plum' },
  processing: { label: 'Diproses', tone: 'bg-pink-soft text-pink-ink' },
  ready: { label: 'Siap', tone: 'bg-emerald-100 text-emerald-800' },
  done: { label: 'Selesai', tone: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Batal', tone: 'bg-red-50 text-red-700' },
};

import type { QueueState } from './types';
export const QUEUE_STATE: Record<QueueState, { label: string; tone: string }> = {
  waiting: { label: 'Waiting', tone: 'bg-lav-soft text-plum' },
  confirmed: { label: 'Confirmed', tone: 'bg-butter text-plum' },
  processing: { label: 'Processing', tone: 'bg-pink-soft text-pink-ink' },
  ready: { label: 'Ready', tone: 'bg-emerald-100 text-emerald-800' },
  completed: { label: 'Completed', tone: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', tone: 'bg-red-50 text-red-700' },
};
export const ORDER_FLOW_V2 = ['menunggu_konfirmasi', 'menunggu_pembayaran', 'pesanan_diterima', 'sedang_diproses', 'siap_diambil', 'sedang_dikirim', 'selesai'] as const;
