'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Bike, CheckCircle2, ChevronLeft, FileImage, MapPin, MessageCircle, Send, Store, Upload, XCircle } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDateTime, minutesLabel, rupiah } from '@/lib/format';
import { ORDER_STATUS, PAYMENT_STATUS, QUEUE_STATE } from '@/lib/status';
import { waLink } from '@/lib/whatsapp';
import type { OrderViewV2, QueueState } from '@/lib/types';
import { useAdmin } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { AppQueueInput } from '@/components/admin/AppQueueInput';
import { LegacyOrderDetail } from '@/components/admin/LegacyOrderDetail';
import { ConfirmDialog, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

type Dlg = null | 'confirm' | 'paid' | 'failed' | 'cancel' | { status: string };
const NEXT: Partial<Record<QueueState, QueueState>> = { confirmed: 'processing', processing: 'ready', ready: 'completed' };

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { can } = useAdmin();
  const sb = supabaseBrowser();
  const { data: o, loading, error, setData, reload } = useLive<OrderViewV2>(
    () => must(sb.rpc('admin_get_order_v2', { p_order_id: id })) as Promise<OrderViewV2>, ['orders', 'payments', 'order_queues'], [id]);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: string, args: Record<string, unknown>, ok: string) => {
    setBusy(true);
    const { data, error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) { toast(errMsg(error), 'error'); return; }
    if (data && typeof data === 'object') setData(data as OrderViewV2); else reload();
    toast(ok); setDlg(null); setNote('');
  };
  const queueStep = async (qid: string, st: QueueState) => {
    const { error } = await sb.rpc('admin_set_queue_state', { p_queue_id: qid, p_status: st, p_note: null });
    if (error) toast(errMsg(error), 'error'); else { toast(`Antrean → ${QUEUE_STATE[st].label}`); reload(); }
  };
  const viewProof = async () => {
    if (!o?.payment?.proof_path) return;
    const { data, error } = await sb.storage.from('payment-proofs').createSignedUrl(o.payment.proof_path, 120);
    if (error || !data) toast(error ? errMsg(error) : 'Gagal membuka', 'error'); else window.open(data.signedUrl, '_blank', 'noopener');
  };
  const uploadProof = async (f: File) => {
    if (!o) return;
    const path = `${o.order_code}/${Date.now()}.${f.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'}`;
    const up = await sb.storage.from('payment-proofs').upload(path, f, { contentType: f.type });
    if (up.error) { toast(errMsg(up.error), 'error'); return; }
    await run('admin_set_payment_proof', { p_order_id: id, p_path: path }, 'Bukti pembayaran tersimpan');
  };

  if (loading && !o) return <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (error || !o) return <p className="sticker bg-red-50 p-4 font-bold text-red-700">{error ?? 'Pesanan tidak ditemukan'}</p>;
  if (!o.is_v2) return <LegacyOrderDetail id={id} />;

  const st = ORDER_STATUS[o.status];
  const pay = o.payment!;
  const unpaid = pay.status !== 'paid';
  const closed = ['selesai', 'dibatalkan'].includes(o.status);
  const targets = ['pesanan_diterima', 'sedang_diproses', 'siap_diambil', ...(o.fulfillment === 'delivery' ? ['sedang_dikirim'] : []), 'selesai'].filter((s) => s !== o.status);
  const custMsg = `Halo ${o.customer_name}! Update pesanan MINCHII ♡\n\nNomor order: ${o.order_code}\nStatus: ${st.label}\nPembayaran: ${PAYMENT_STATUS[pay.status].label}\n${o.suborders.map((s) => `${s.brand_name} (${s.outlet.name}) antrean ${s.queue?.queue_number ?? '-'}`).join('\n')}\nTotal: ${rupiah(o.total)}`;

  return (
    <div className="space-y-5">
      <Link href="/admin/pesanan" className="chip-ink inline-flex items-center gap-1 px-3 py-1.5 text-sm"><ChevronLeft size={16} /> Semua pesanan</Link>

      <section className="sticker p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold">{o.order_code}</h1>
            <p className="text-sm text-plum-soft">Dibuat {fmtDateTime(o.created_at)}{o.paid_at ? ` · lunas ${fmtDateTime(o.paid_at)}` : ''}{o.wa_sent_at ? ` · WA dikirim customer ${fmtDateTime(o.wa_sent_at)}` : ''}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-sm font-black">
              <span className={cn('rounded-full border-2 border-plum px-3 py-1', st.tone)}>Pesanan: {st.label}</span>
              <span className={cn('rounded-full border-2 border-plum px-3 py-1', PAYMENT_STATUS[pay.status].tone)}>Bayar: {PAYMENT_STATUS[pay.status].label}</span>
              <span className="chip-ink inline-flex items-center gap-1 px-3 py-1">{o.fulfillment === 'delivery' ? <Bike size={14} /> : <Store size={14} />}{o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'} · {o.payment_channel === 'online' ? 'Online' : 'WhatsApp'}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="font-display text-3xl font-extrabold text-pink-ink">{rupiah(o.total)}</p>
            <a href={waLink(o.customer_whatsapp, custMsg)} target="_blank" rel="noopener noreferrer" className={cn(btn.wa, 'mt-2 px-4 py-2 text-sm')}><MessageCircle size={16} /> Hubungi customer</a>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t-2 border-dashed border-plum/30 pt-4">
          {o.status === 'menunggu_konfirmasi' && <button className={btn.primary} onClick={() => setDlg('confirm')}><Send size={17} /> Konfirmasi pesanan</button>}
          {unpaid && !closed && <button className={btn.primary} onClick={() => setDlg('paid')}><CheckCircle2 size={17} /> Verifikasi pembayaran</button>}
          {unpaid && !closed && <button className={btn.soft} onClick={() => setDlg('failed')}><XCircle size={17} /> Tandai gagal</button>}
          {!unpaid && !closed && targets.map((s) => <button key={s} className={btn.soft} onClick={() => setDlg({ status: s })}>→ {ORDER_STATUS[s as keyof typeof ORDER_STATUS].label}</button>)}
          {!closed && (can('admin') || !['sedang_diproses', 'siap_diambil', 'sedang_dikirim'].includes(o.status)) && <button className={cn(btn.ghost, 'text-red-600')} onClick={() => setDlg('cancel')}>Batalkan</button>}
        </div>
        {o.payment_channel === 'online' && unpaid && <p className="mt-2 text-xs text-plum-soft">Pembayaran online diverifikasi otomatis lewat webhook Midtrans. Verifikasi manual hanya untuk admin/owner dengan catatan bukti.</p>}
        {o.cancel_reason && <p className="mt-3 rounded-2xl border-2 border-plum bg-red-50 p-3 text-sm font-bold text-red-700">Alasan batal: {o.cancel_reason}</p>}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="sticker p-5">
          <h2 className="mb-3 font-display text-xl font-extrabold">Informasi customer</h2>
          <dl className="grid grid-cols-[130px_1fr] gap-y-1.5 text-sm">
            <dt className="text-plum-soft">Nama</dt><dd className="font-bold">{o.customer_name}</dd>
            <dt className="text-plum-soft">WhatsApp</dt><dd className="font-bold">+{o.customer_whatsapp}</dd>
            <dt className="text-plum-soft">Nomor order</dt><dd>{o.order_code}</dd>
            <dt className="text-plum-soft">Nomor antrean</dt><dd>{o.suborders.map((s) => `${s.queue?.queue_number ?? '-'} (${s.outlet.name})`).join(', ')}</dd>
            <dt className="text-plum-soft">Brand</dt><dd>{Array.from(new Set(o.suborders.map((s) => s.brand_name))).join(', ')}</dd>
            <dt className="text-plum-soft">Lokasi customer</dt><dd>{o.customer_location ?? '-'}</dd>
            <dt className="text-plum-soft">Penerimaan</dt><dd>{o.fulfillment === 'delivery' ? 'Delivery' : `Pickup · ${o.pickup_type === 'now' ? 'secepatnya' : fmtDateTime(o.pickup_time)}`}</dd>
            {o.delivery && <><dt className="text-plum-soft">Alamat kirim</dt><dd><b>{o.delivery.recipient_name}</b> (+{o.delivery.recipient_whatsapp})<br />{o.delivery.address}, {o.delivery.district ? o.delivery.district + ', ' : ''}{o.delivery.city}{o.delivery.notes ? <><br /><i>{o.delivery.notes}</i></> : null}</dd></>}
            <dt className="text-plum-soft">Catatan</dt><dd className="italic">{o.notes ?? '-'}</dd>
            {o.customer_id && <><dt className="text-plum-soft">Riwayat</dt><dd><Link className="font-bold underline" href={`/admin/customer?id=${o.customer_id}`}>Lihat pesanan customer ini</Link></dd></>}
          </dl>
        </section>
        <section className="sticker p-5">
          <h2 className="mb-3 font-display text-xl font-extrabold">Pembayaran</h2>
          <dl className="grid grid-cols-[130px_1fr] gap-y-1.5 text-sm">
            <dt className="text-plum-soft">Kanal</dt><dd className="font-bold">{pay.channel === 'online' ? `Online (${pay.provider})` : 'WhatsApp (manual)'}</dd>
            <dt className="text-plum-soft">Status</dt><dd>{PAYMENT_STATUS[pay.status].label}</dd>
            <dt className="text-plum-soft">Jenis</dt><dd>{pay.payment_type ?? '-'}</dd>
            {pay.gateway_order_id && <><dt className="text-plum-soft">ID gateway</dt><dd className="font-mono text-xs">{pay.gateway_order_id} (percobaan {pay.attempts})</dd></>}
            <dt className="text-plum-soft">Kedaluwarsa</dt><dd>{fmtDateTime(pay.expires_at)}</dd>
            <dt className="text-plum-soft">Lunas</dt><dd>{fmtDateTime(pay.paid_at)}</dd>
            {pay.failure_reason && <><dt className="text-plum-soft">Catatan</dt><dd className="text-red-700">{pay.failure_reason}</dd></>}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            {pay.proof_path && <button className={btn.soft} onClick={viewProof}><FileImage size={16} /> Lihat bukti</button>}
            <label className={cn(btn.ghost, 'cursor-pointer')}><Upload size={16} /> {pay.proof_path ? 'Ganti bukti' : 'Simpan bukti dari WA'}
              <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadProof(f); e.target.value = ''; }} /></label>
            <Link href={`/admin/pembayaran?order=${o.order_code}`} className={btn.ghost}>Riwayat transaksi</Link>
          </div>
        </section>
      </div>

      {o.suborders.map((s) => (
        <section key={s.id} className="sticker overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-plum p-4" style={{ background: `${s.brand_color}44` }}>
            <div>
              <p className="text-xs font-extrabold uppercase">{s.brand_name} · {s.sub_code}</p>
              <p className="flex items-center gap-1 font-display text-lg font-extrabold"><MapPin size={15} /> {s.outlet.name}</p>
              <p className="text-xs">{s.outlet.address}, {s.outlet.city}{s.outlet.phone ? ` · ${s.outlet.phone}` : ''}</p>
            </div>
            {s.queue && (
              <div className="flex items-center gap-3">
                <div className="rounded-2xl border-[2.5px] border-plum bg-cream px-4 py-2 text-center">
                  <p className="text-[10px] font-black uppercase">Antrean {s.queue.queue_date}</p>
                  <p className="font-display text-3xl font-extrabold">{s.queue.queue_number}</p>
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-black', QUEUE_STATE[s.queue.status].tone)}>{QUEUE_STATE[s.queue.status].label}</span>
                  <div className="mt-2 w-36"><AppQueueInput queueId={s.queue.id} value={s.queue.app_queue_number} disabled={s.queue.status === 'cancelled'} onSaved={reload} /></div>
                </div>
                {NEXT[s.queue.status] && !unpaid && <button className={btn.primary} onClick={() => queueStep(s.queue!.id, NEXT[s.queue!.status]!)}>→ {QUEUE_STATE[NEXT[s.queue.status]!].label}</button>}
              </div>
            )}
          </header>
          <div className="p-4 text-sm">
            {s.items.map((it, i) => (
              <div key={i} className="flex justify-between gap-2 py-1"><span><b>{it.quantity}× {it.product_name}</b> <span className="text-plum-soft">@ {rupiah(it.unit_price)} · {it.options_text}</span>{it.notes && <i> — {it.notes}</i>}</span><b>{rupiah(it.line_total)}</b></div>
            ))}
            <p className="mt-2 border-t-2 border-dashed border-plum/30 pt-2 text-xs">Subtotal {rupiah(s.subtotal)} · jasa {rupiah(s.service_fee + s.extra_fee)} · ongkir {rupiah(s.delivery_fee)} · diskon −{rupiah(s.discount)} · <b>total {rupiah(s.total)}</b>{s.queue && ['waiting', 'confirmed', 'processing'].includes(s.queue.status) ? ` · ${s.queue.ahead} di depan, ${minutesLabel(s.queue.estimate_minutes)}` : ''}</p>
          </div>
        </section>
      ))}

      <section className="sticker p-5">
        <h2 className="mb-3 font-display text-xl font-extrabold">Riwayat & notifikasi</h2>
        <ol className="space-y-1.5 border-l-[2.5px] border-plum pl-4 text-sm">
          {o.timeline.map((t, i) => <li key={i}><b>{t.status ? ORDER_STATUS[t.status as keyof typeof ORDER_STATUS]?.label ?? t.status : t.event}</b> <span className="text-plum-soft">· {fmtDateTime(t.at)}{t.note ? ` · ${t.note}` : ''}</span></li>)}
        </ol>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {o.notifications.map((n, i) => <li key={i} className="rounded-2xl bg-lav-soft p-2 text-xs"><b>{n.title}</b>{n.body ? ` — ${n.body}` : ''}<br /><span className="text-plum-soft">{fmtDateTime(n.at)}</span></li>)}
        </ul>
      </section>

      <ConfirmDialog open={dlg === 'confirm'} busy={busy} title="Konfirmasi pesanan?" confirmLabel="Konfirmasi" text="Pastikan menu tersedia di outlet, lalu kirim instruksi pembayaran ke customer lewat WhatsApp."
        onClose={() => setDlg(null)} onConfirm={() => run('admin_confirm_order', { p_order_id: id, p_note: note || null }, 'Pesanan dikonfirmasi')}>
        <input className={cn(input, 'mt-3')} placeholder="Catatan (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={dlg === 'paid'} busy={busy} title="Verifikasi pembayaran?" confirmLabel="Ya, dana sudah masuk" text={`Pastikan ${rupiah(o.total)} sudah masuk. Antrean semua outlet akan dikonfirmasi.`}
        onClose={() => setDlg(null)} onConfirm={() => run('admin_mark_paid', { p_order_id: id, p_note: note || null }, 'Pembayaran diverifikasi')}>
        <input className={cn(input, 'mt-3')} placeholder={o.payment_channel === 'online' ? 'Catatan bukti (wajib untuk online)' : 'Catatan (mis. cek mutasi BCA)'} value={note} onChange={(e) => setNote(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={dlg === 'failed'} busy={busy} danger title="Tandai pembayaran gagal?" confirmLabel="Tandai gagal"
        onClose={() => setDlg(null)} onConfirm={() => run('admin_payment_failed', { p_order_id: id, p_reason: note }, 'Pembayaran ditandai gagal')}>
        <input className={cn(input, 'mt-3')} placeholder="Alasan (wajib)" value={note} onChange={(e) => setNote(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={dlg === 'cancel'} busy={busy} danger title="Batalkan pesanan?" confirmLabel="Batalkan" text={pay.status === 'paid' ? 'Pesanan sudah dibayar — lakukan pengembalian dana ke customer.' : 'Antrean & tagihan ikut dibatalkan.'}
        onClose={() => setDlg(null)} onConfirm={() => run('admin_cancel_order_v2', { p_order_id: id, p_reason: note }, 'Pesanan dibatalkan')}>
        <input className={cn(input, 'mt-3')} placeholder="Alasan pembatalan (wajib)" value={note} onChange={(e) => setNote(e.target.value)} />
      </ConfirmDialog>
      <ConfirmDialog open={typeof dlg === 'object' && dlg !== null} busy={busy} title={dlg && typeof dlg === 'object' ? `Ubah status ke “${ORDER_STATUS[dlg.status as keyof typeof ORDER_STATUS].label}”?` : ''}
        onClose={() => setDlg(null)} onConfirm={() => dlg && typeof dlg === 'object' && run('admin_set_order_status_v2', { p_order_id: id, p_status: dlg.status, p_note: null }, 'Status diperbarui')} />
    </div>
  );
}
