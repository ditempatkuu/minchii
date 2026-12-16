'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronLeft, ExternalLink, FileImage, MessageCircle, Upload, XCircle } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, minutesLabel, rupiah } from '@/lib/format';
import { ORDER_STATUS, PAYMENT_STATUS, QUEUE_STATUS } from '@/lib/status';
import { orderLinesText, waLink } from '@/lib/whatsapp';
import type { OrderStatus, OrderView } from '@/lib/types';
import { useAdmin } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { ConfirmDialog, Skeleton, btn, card, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

const NEXT_STATUSES: OrderStatus[] = ['pesanan_diterima', 'sedang_diproses', 'siap_diambil', 'selesai'];

/** Detail pesanan versi lama (sebelum sistem outlet) — dipertahankan untuk data lama. */
export function LegacyOrderDetail({ id }: { id: string }) {
  const toast = useToast();
  const { can } = useAdmin();
  const sb = supabaseBrowser();
  const { data: o, loading, error, setData } = useLive<OrderView>(
    () => must(sb.rpc('admin_get_order', { p_order_id: id })) as Promise<OrderView>, ['orders', 'payments', 'queues'], [id]);
  const [dlg, setDlg] = useState<null | 'confirm' | 'reject' | 'cancel' | { status: OrderStatus }>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: string, args: Record<string, unknown>, ok: string) => {
    setBusy(true);
    const { data, error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) { toast(errMsg(error), 'error'); return false; }
    if (data) setData(data as OrderView);
    toast(ok); setDlg(null); setReason('');
    return true;
  };

  const viewProof = async () => {
    if (!o?.proof_path) return;
    const { data, error } = await sb.storage.from('payment-proofs').createSignedUrl(o.proof_path, 120);
    if (error || !data) { toast(error ? errMsg(error) : 'Gagal membuka', 'error'); return; }
    window.open(data.signedUrl, '_blank', 'noopener');
  };
  const uploadProof = async (f: File) => {
    if (!o) return;
    if (f.size > 5 * 1024 * 1024) { toast('Maksimal 5 MB', 'error'); return; }
    const ext = f.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${o.order_code}/${Date.now()}.${ext}`;
    const up = await sb.storage.from('payment-proofs').upload(path, f, { contentType: f.type });
    if (up.error) { toast(errMsg(up.error), 'error'); return; }
    await run('admin_set_payment_proof', { p_order_id: id, p_path: path }, 'Bukti pembayaran tersimpan');
    setData({ ...o, proof_path: path });
  };

  if (loading && !o) return <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (error || !o) return <p className="rounded-2xl bg-red-50 p-4 font-bold text-red-700">{error ?? 'Pesanan tidak ditemukan'}</p>;

  const st = ORDER_STATUS[o.status];
  const awaiting = o.status === 'menunggu_pembayaran' || o.status === 'menunggu_verifikasi';
  const active = !awaiting && !['selesai', 'dibatalkan'].includes(o.status);
  const cancellable = !['selesai', 'dibatalkan'].includes(o.status) && (can('admin') || !['sedang_diproses', 'siap_diambil'].includes(o.status));
  const custMsg = `Halo ${o.customer_name}! Update pesanan minchii! coffe ♡\n\nOrder ID: ${o.order_code}\nStatus: ${st.label}${o.queues.length ? `\nAntrean: ${o.queues.map((q) => `${q.brand_name} ${q.queue_code}`).join(', ')}` : ''}\n\n${orderLinesText(o)}\nTotal: ${rupiah(o.total)}`;

  return (
    <div className="space-y-5">
      <Link href="/admin/pesanan" className="inline-flex items-center gap-1 text-sm font-bold text-plum-soft hover:text-plum"><ChevronLeft size={16} /> Semua pesanan</Link>

      <section className={cn(card, 'p-5')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">{o.order_code}</h1>
            <p className="text-sm text-plum-soft">Dibuat {fmtDateTime(o.created_at)}{o.paid_at ? ` · dibayar ${fmtDateTime(o.paid_at)}` : ''}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className={cn('rounded-full px-3 py-1 text-sm font-black', st.tone)}>{st.emoji} {st.label}</span>
              <span className={cn('rounded-full px-3 py-1 text-sm font-black', PAYMENT_STATUS[o.payment_status].tone)}>{PAYMENT_STATUS[o.payment_status].label}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-black text-pink-ink">{rupiah(o.total)}</p>
            <a href={waLink(o.customer_whatsapp, custMsg)} target="_blank" rel="noopener noreferrer" className={cn(btn.wa, 'mt-2 px-4 py-2 text-sm')}><MessageCircle size={16} /> Chat pelanggan</a>
          </div>
        </div>

        {/* Aksi */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-lav-soft pt-4">
          {awaiting && (
            <>
              <button className={btn.primary} onClick={() => setDlg('confirm')}><CheckCircle2 size={18} /> Konfirmasi pembayaran</button>
              <button className={btn.soft} onClick={() => setDlg('reject')}><XCircle size={18} /> Tolak pembayaran</button>
            </>
          )}
          {active && NEXT_STATUSES.filter((s) => s !== o.status).map((s) => (
            <button key={s} className={btn.soft} onClick={() => setDlg({ status: s })}>→ {ORDER_STATUS[s].label}</button>
          ))}
          {cancellable && <button className={cn(btn.ghost, 'text-red-600 hover:bg-red-50')} onClick={() => setDlg('cancel')}>Batalkan pesanan</button>}
        </div>
        {awaiting && <p className="mt-2 text-xs text-plum-soft">Cek mutasi QRIS / bukti di WhatsApp sebelum konfirmasi. Nomor antrean dibuat otomatis setelah konfirmasi.</p>}
        {o.cancel_reason && <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">Alasan batal: {o.cancel_reason}</p>}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={cn(card, 'p-5')}>
          <h2 className="mb-3 font-black">Pelanggan & pickup</h2>
          <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 text-sm">
            <dt className="text-plum-soft">Nama</dt><dd className="font-bold">{o.customer_name}</dd>
            <dt className="text-plum-soft">WhatsApp</dt><dd className="font-bold">+{o.customer_whatsapp}</dd>
            <dt className="text-plum-soft">Lokasi</dt><dd><b>{o.pickup_location?.name}</b><br /><span className="text-plum-soft">{o.pickup_location?.address}</span></dd>
            <dt className="text-plum-soft">Metode</dt><dd>{o.pickup_method}</dd>
            <dt className="text-plum-soft">Waktu</dt><dd className="font-bold">{o.pickup_type === 'now' ? 'Sekarang' : fmtDateTime(o.pickup_time)}</dd>
            {o.notes && <><dt className="text-plum-soft">Catatan</dt><dd className="italic">{o.notes}</dd></>}
          </dl>
        </section>

        <section className={cn(card, 'p-5')}>
          <h2 className="mb-3 font-black">Pembayaran</h2>
          <dl className="grid grid-cols-[150px_1fr] gap-y-1.5 text-sm">
            <dt className="text-plum-soft">Metode</dt><dd className="font-bold uppercase">{o.payment_method} · manual</dd>
            <dt className="text-plum-soft">Ditandai bayar</dt><dd>{fmtDateTime(o.customer_marked_paid_at)}</dd>
            <dt className="text-plum-soft">Diverifikasi</dt><dd>{fmtDateTime(o.verified_at)}</dd>
            {o.rejected_reason && <><dt className="text-plum-soft">Ditolak</dt><dd className="text-red-700">{o.rejected_reason}</dd></>}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            {o.proof_path && <button className={btn.soft} onClick={viewProof}><FileImage size={16} /> Lihat bukti</button>}
            <label className={cn(btn.ghost, 'cursor-pointer')}>
              <Upload size={16} /> {o.proof_path ? 'Ganti bukti' : 'Simpan bukti dari WA'}
              <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadProof(f); e.target.value = ''; }} />
            </label>
          </div>
        </section>
      </div>

      <section className={cn(card, 'p-5')}>
        <h2 className="mb-3 font-black">Item pesanan</h2>
        <ul className="divide-y divide-lav-soft">
          {o.items.map((it, i) => (
            <li key={i} className="flex justify-between gap-3 py-2">
              <div>
                <span className="rounded-full px-2 py-0.5 text-[11px] font-black" style={{ background: `${it.brand_color}55` }}>{it.brand_name}</span>
                <p className="mt-1 font-extrabold">{it.quantity}× {it.product_name} <span className="font-normal text-plum-soft">@ {rupiah(it.unit_price)}</span></p>
                <p className="text-xs text-plum-soft">{it.options_text}</p>
                {it.notes && <p className="text-xs italic">“{it.notes}”</p>}
              </div>
              <span className="font-black">{rupiah(it.line_total)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-dashed border-lav pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{rupiah(o.subtotal)}</dd></div>
          {o.service_fee > 0 && <div className="flex justify-between"><dt>Biaya layanan</dt><dd>{rupiah(o.service_fee)}</dd></div>}
          {o.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Diskon {o.promo_code}</dt><dd>−{rupiah(o.discount)}</dd></div>}
          <div className="flex justify-between text-lg font-black"><dt>Total</dt><dd>{rupiah(o.total)}</dd></div>
        </dl>
      </section>

      {o.queues.length > 0 && (
        <section className={cn(card, 'p-5')}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-black">Antrean</h2>
            <Link href="/admin/antrean" className="inline-flex items-center gap-1 text-sm font-bold text-plum-soft hover:text-plum">Kelola antrean <ExternalLink size={14} /></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {o.queues.map((q) => (
              <div key={q.id} className="rounded-2xl p-3 ring-1 ring-lav-soft" style={{ background: `${q.brand_color}22` }}>
                <p className="text-sm font-bold">{q.brand_name}</p>
                <p className="text-3xl font-black">{q.queue_code}</p>
                <span className={cn('rounded-full px-2 py-0.5 text-xs font-black', QUEUE_STATUS[q.status].tone)}>{QUEUE_STATUS[q.status].label}</span>
                {['waiting', 'called', 'processing'].includes(q.status) && <p className="mt-1 text-xs text-plum-soft">{q.ahead} di depan · {minutesLabel(q.estimate_minutes)}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className={cn(card, 'p-5')}>
        <h2 className="mb-3 font-black">Riwayat</h2>
        <ol className="space-y-2 border-l-2 border-lav pl-4 text-sm">
          {o.timeline.map((t, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[23px] top-1.5 h-3 w-3 rounded-full bg-lav-deep ring-4 ring-white" />
              <b>{t.status ? ORDER_STATUS[t.status].label : t.event === 'queue_created' ? 'Antrean dibuat' : t.event}</b>
              <span className="text-plum-soft"> · {fmtDateTime(t.at)}{t.note ? ` · ${t.note}` : ''}</span>
            </li>
          ))}
        </ol>
      </section>

      <ConfirmDialog open={dlg === 'confirm'} busy={busy} title="Konfirmasi pembayaran?" confirmLabel="Ya, sudah masuk"
        text={`Pastikan dana ${rupiah(o.total)} sudah masuk. Nomor antrean akan dibuat untuk setiap brand.`}
        onClose={() => setDlg(null)} onConfirm={() => run('admin_confirm_payment', { p_order_id: id, p_note: null }, 'Pembayaran dikonfirmasi & antrean dibuat')} />
      <ConfirmDialog open={dlg === 'reject'} busy={busy} title="Tolak pembayaran?" confirmLabel="Tolak" danger
        onClose={() => setDlg(null)} onConfirm={() => reason.trim().length >= 3 ? run('admin_reject_payment', { p_order_id: id, p_reason: reason }, 'Pembayaran ditolak') : toast('Isi alasan', 'error')}>
        <textarea className={cn(input, 'mt-2')} rows={2} placeholder="Alasan (mis. nominal kurang, bukti tidak terbaca)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={dlg === 'cancel'} busy={busy} title="Batalkan pesanan?" confirmLabel="Batalkan" danger
        text={o.payment_status === 'paid' ? 'Pesanan ini sudah dibayar — lakukan pengembalian dana manual ke pelanggan.' : undefined}
        onClose={() => setDlg(null)} onConfirm={() => reason.trim().length >= 3 ? run('admin_cancel_order', { p_order_id: id, p_reason: reason }, 'Pesanan dibatalkan') : toast('Alasan wajib diisi', 'error')}>
        <textarea className={cn(input, 'mt-2')} rows={2} placeholder="Alasan pembatalan (wajib)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={typeof dlg === 'object' && dlg !== null} busy={busy} title={dlg && typeof dlg === 'object' ? `Ubah status ke “${ORDER_STATUS[dlg.status].label}”?` : ''}
        onClose={() => setDlg(null)} onConfirm={() => dlg && typeof dlg === 'object' && run('admin_set_order_status', { p_order_id: id, p_status: dlg.status, p_note: null }, 'Status diperbarui')} />
    </div>
  );
}
