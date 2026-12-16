'use client';
import { useEffect, useMemo, useState } from 'react';
import { Plus, Power, Save, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DAY_NAMES, cn, errMsg } from '@/lib/format';
import { DEFAULT_WA_TEMPLATE, buildWaMessage } from '@/lib/whatsapp';
import type { FaqItem, OrderView, StoreSettings, StoreStatus } from '@/lib/types';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { ImageUpload } from '@/components/admin/ImageUpload';
import { StorePill } from '@/components/Shell';
import { Skeleton, btn, card, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

const SAMPLE_ORDER: OrderView = {
  id: null, order_code: 'MC261207-ABCDE', customer_name: 'Nadia', customer_whatsapp: '••••1234', status: 'menunggu_pembayaran', payment_status: 'unpaid',
  payment_method: 'qris', customer_marked_paid_at: null, verified_at: null, rejected_reason: null, proof_path: null, created_at: new Date().toISOString(),
  paid_at: null, completed_at: null, pickup_type: 'now', pickup_time: null, pickup_method: 'Ambil sendiri di outlet',
  pickup_location: { name: 'Outlet contoh', address: 'Jl. Contoh No. 1', maps_url: null }, notes: null, subtotal: 33000, service_fee: 0, discount: 0, total: 33000,
  promo_code: null, cancel_reason: null, queues: [], timeline: [],
  items: [{ brand_id: '', brand_name: 'Tomoro Coffee', brand_color: '#E8A87C', product_name: 'Es Kopi Susu Aren', quantity: 1, unit_price: 15000, line_total: 15000, options_text: 'Ukuran: Small, Gula: Less', notes: null },
    { brand_id: '', brand_name: 'Mixue', brand_color: '#F28B9B', product_name: 'Lemon Tea', quantity: 1, unit_price: 18000, line_total: 18000, options_text: 'Ukuran: Large, Es: Less Ice', notes: null }],
};

// Komponen tata letak didefinisikan di luar agar input tidak kehilangan fokus saat mengetik.
function Section({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={cn(card, 'space-y-3 p-5', className)}><h2 className="text-lg font-black">{title}</h2>{children}</section>;
}
function L({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="block"><span className="mb-1 block text-sm font-extrabold">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-plum-soft">{hint}</span>}</label>;
}

export default function SettingsPage() { return <RequireRole min="admin"><Settings /></RequireRole>; }

function Settings() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const [s, setS] = useState<StoreSettings | null>(null);
  const [status, setStatus] = useState<StoreStatus | null>(null);
  const [saving, setSaving] = useState(false);

  const loadStatus = () => sb.rpc('store_status').then(({ data }) => setStatus(data as StoreStatus));
  useEffect(() => {
    sb.from('store_settings').select('*').eq('id', 1).single().then(({ data, error }) => { if (error) toast(errMsg(error), 'error'); else setS(data as StoreSettings); });
    loadStatus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useMemo(() => (s ? buildWaMessage(s.checkout_message_template, SAMPLE_ORDER) : ''), [s]);

  if (!s) return <Skeleton className="h-96" />;
  const set = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => setS({ ...s, [k]: v });

  const save = async (patch?: Partial<StoreSettings>) => {
    const body = patch ?? s;
    if (!patch) {
      const wa = s.whatsapp.replace(/\D/g, '').replace(/^0/, '62');
      if (!/^62\d{8,13}$/.test(wa)) { toast('Nomor WhatsApp toko tidak valid', 'error'); return; }
      if (!s.pickup_methods.filter(Boolean).length) { toast('Minimal satu metode pickup', 'error'); return; }
      body.whatsapp = wa;
      const ch = (s.whatsapp_channel_url ?? '').trim();
      if (ch && !/^https:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+\/?$/.test(ch)) { toast('Link Saluran WhatsApp harus berformat https://whatsapp.com/channel/…', 'error'); return; }
      body.whatsapp_channel_url = ch || null;
      body.close_reason = s.close_reason?.trim() || null;
    }
    setSaving(true);
    const rest: Partial<StoreSettings> = { ...body };
    delete rest.id;
    const clean = { ...rest, pickup_methods: (rest.pickup_methods ?? s.pickup_methods).map((m) => m.trim()).filter(Boolean),
      faq: (rest.faq ?? s.faq).filter((f) => f.q.trim() && f.a.trim()) };
    const { data, error } = await sb.from('store_settings').update(patch ?? clean).eq('id', 1).select().single();
    setSaving(false);
    if (error) { toast(errMsg(error), 'error'); return; }
    setS(data as StoreSettings); loadStatus(); toast('Pengaturan tersimpan');
  };

  return (
    <div>
      <PageHead title="Pengaturan toko" desc="Semua perubahan langsung tersinkron ke website pelanggan."
        action={<button className={btn.primary} onClick={() => save()} disabled={saving}><Save size={18} /> {saving ? 'Menyimpan…' : 'Simpan semua'}</button>} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Status toko">
          <div className="flex flex-wrap items-center gap-3">
            <StorePill status={status} />
            <span className="text-sm text-plum-soft">{status?.is_open ? 'Pelanggan bisa checkout.' : status?.reason === 'manual' ? 'Ditutup manual.' : status?.reason === 'libur' ? 'Hari ini libur.' : 'Di luar jam operasional.'} (jam lokal {status?.local_time})</span>
          </div>
          <button className={cn(s.is_open ? btn.danger : btn.primary, 'w-full')} onClick={() => save({ is_open: !s.is_open, ...(s.is_open ? { close_reason: s.close_reason?.trim() || null } : {}) })}>
            <Power size={18} /> {s.is_open ? 'Tutup toko sekarang (CLOSED)' : 'Buka toko (OPEN)'}
          </button>
          <L label="Alasan tutup (tampil di popup pelanggan)" hint="Mis. Close order MATLIS, libur, atau maintenance. Kosong = alasan otomatis (manual/libur/di luar jam).">
            <input className={input} maxLength={160} value={s.close_reason ?? ''} onChange={(e) => set('close_reason', e.target.value)} placeholder="Contoh: Tutup sementara, buka lagi besok jam 09.00" />
          </L>
          <L label="Link Saluran WhatsApp" hint="Format https://whatsapp.com/channel/… (kosongkan bila tidak ada).">
            <input className={input} value={s.whatsapp_channel_url ?? ''} onChange={(e) => set('whatsapp_channel_url', e.target.value)} placeholder="https://whatsapp.com/channel/…" />
          </L>
          <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={s.use_hours} onChange={(e) => set('use_hours', e.target.checked)} /> Buka/tutup otomatis mengikuti jam operasional</label>
          <div className="space-y-1.5">
            {Object.keys(DAY_NAMES).map((d) => {
              const h = s.operating_hours[d] ?? { open: '09:00', close: '21:00', closed: false };
              const upd = (p: Partial<typeof h>) => set('operating_hours', { ...s.operating_hours, [d]: { ...h, ...p } });
              return (
                <div key={d} className="flex items-center gap-2 text-sm">
                  <span className="w-16 font-bold">{DAY_NAMES[d]}</span>
                  <input type="time" aria-label={`Buka ${DAY_NAMES[d]}`} disabled={h.closed} className={cn(input, 'px-2 py-1.5')} value={h.open ?? ''} onChange={(e) => upd({ open: e.target.value })} />
                  <span>–</span>
                  <input type="time" aria-label={`Tutup ${DAY_NAMES[d]}`} disabled={h.closed} className={cn(input, 'px-2 py-1.5')} value={h.close ?? ''} onChange={(e) => upd({ close: e.target.value })} />
                  <label className="flex shrink-0 items-center gap-1 font-bold"><input type="checkbox" className="accent-pink-deep" checked={!!h.closed} onChange={(e) => upd({ closed: e.target.checked })} /> Libur</label>
                </div>
              );
            })}
          </div>
          <L label="Pesan saat tutup"><input className={input} value={s.closed_message} onChange={(e) => set('closed_message', e.target.value)} /></L>
        </Section>

        <Section title="Informasi toko">
          <L label="Nama toko"><input className={input} value={s.store_name} onChange={(e) => set('store_name', e.target.value)} /></L>
          <L label="Tagline / slogan"><input className={input} value={s.tagline} onChange={(e) => set('tagline', e.target.value)} /></L>
          <L label="Pengumuman (bar kuning di atas website, kosongkan untuk sembunyikan)"><input className={input} value={s.announcement ?? ''} onChange={(e) => set('announcement', e.target.value || null)} /></L>
          <div className="grid gap-3 sm:grid-cols-2">
            <L label="Nomor WhatsApp order" hint="Format bebas, disimpan sebagai 62…"><input className={input} value={s.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></L>
            <L label="Instagram (tanpa @)"><input className={input} value={s.instagram} onChange={(e) => set('instagram', e.target.value.replace('@', ''))} /></L>
            <L label="Nama pemilik"><input className={input} value={s.owner_name} onChange={(e) => set('owner_name', e.target.value)} /></L>
            <L label="Biaya jasa per cup cadangan (Rp)" hint="Dipakai jika tidak ada aturan di menu Biaya"><input type="number" min={0} className={input} value={s.service_fee_per_cup} onChange={(e) => set('service_fee_per_cup', Math.max(0, +e.target.value))} /></L>
            <L label="Maks. pesanan belum bayar per nomor"><input type="number" min={1} max={20} className={input} value={s.max_pending_per_phone} onChange={(e) => set('max_pending_per_phone', +e.target.value)} /></L>
          </div>
          <ImageUpload value={s.mascot_image_url} onChange={(u) => set('mascot_image_url', u)} folder="mascot" label="Gambar maskot (opsional — hanya aset berlisensi; kosong = maskot kelinci Mimi original)" />
        </Section>

        <Section title="Metode pembayaran & notifikasi">
          <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={s.whatsapp_order_enabled !== false} onChange={(e) => set('whatsapp_order_enabled', e.target.checked)} /> Order via WhatsApp (konfirmasi & pembayaran manual)</label>
          <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={!!s.wa_notify_enabled} onChange={(e) => set('wa_notify_enabled', e.target.checked)} /> Kirim notifikasi status ke WhatsApp customer</label>
          <p className="rounded-2xl border-2 border-plum bg-butter/70 p-3 text-xs">Pembayaran online butuh <code>MIDTRANS_SERVER_KEY</code>, dan WhatsApp otomatis butuh <code>WA_PROVIDER_TOKEN</code> di environment server (lihat README). Tanpa itu, notifikasi tetap tampil di dashboard & halaman pesanan.</p>
        </Section>

        <Section title="Pembayaran QRIS (manual via WhatsApp)">
          <ImageUpload value={s.qris_image_url} onChange={(u) => set('qris_image_url', u)} folder="qris" label="Gambar QRIS" />
          {s.qris_image_url && <img src={s.qris_image_url} alt="Preview QRIS" className="mx-auto w-48 rounded-2xl ring-1 ring-lav" />}
          <L label="Nama merchant QRIS"><input className={input} value={s.qris_merchant_name ?? ''} onChange={(e) => set('qris_merchant_name', e.target.value || null)} /></L>
          <L label="Instruksi pembayaran"><textarea className={input} rows={5} value={s.payment_instructions} onChange={(e) => set('payment_instructions', e.target.value)} /></L>
          <p className="rounded-2xl bg-lav-soft p-3 text-xs font-semibold">Versi ini memakai verifikasi manual. Untuk QRIS dinamis otomatis, lihat bagian “Payment gateway” di README.</p>
        </Section>

        <Section title="Pesan WhatsApp otomatis (checkout)">
          <L label="Template" hint="Placeholder: {order_id} {nama} {pesanan} {brand} {subtotal} {diskon} {total} {pickup} {lokasi} {pembayaran} {catatan} {antrean}">
            <textarea className={cn(input, 'font-mono text-xs')} rows={10} value={s.checkout_message_template} onChange={(e) => set('checkout_message_template', e.target.value)} />
          </L>
          <button className={btn.ghost} onClick={() => set('checkout_message_template', DEFAULT_WA_TEMPLATE)}>Pakai template bawaan</button>
          <div><p className="mb-1 text-sm font-extrabold">Preview</p><pre className="whitespace-pre-wrap rounded-2xl bg-[#E7FFDB] p-3 text-xs">{preview}</pre></div>
        </Section>

        <Section title="Pickup">
          <L label="Informasi pickup"><textarea className={input} rows={3} value={s.pickup_info} onChange={(e) => set('pickup_info', e.target.value)} /></L>
          <div>
            <p className="mb-1 text-sm font-extrabold">Metode pickup</p>
            {s.pickup_methods.map((m, i) => (
              <div key={i} className="mb-2 flex gap-2">
                <input className={input} value={m} onChange={(e) => set('pickup_methods', s.pickup_methods.map((x, j) => (j === i ? e.target.value : x)))} />
                <button aria-label="Hapus metode" className={btn.ghost} onClick={() => set('pickup_methods', s.pickup_methods.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
              </div>
            ))}
            <button className={btn.ghost} onClick={() => set('pickup_methods', [...s.pickup_methods, ''])}><Plus size={16} /> Tambah metode</button>
          </div>
          <p className="rounded-2xl border-2 border-plum bg-lav-soft p-3 text-sm">Lokasi outlet, area & ongkir delivery sekarang diatur di menu <a className="font-bold underline" href="/admin/outlet">Outlet</a>.</p>
        </Section>

        <Section title="Syarat, garansi & FAQ" className="lg:col-span-2">
          <div className="grid gap-4 lg:grid-cols-2">
            <L label="Syarat & ketentuan (satu poin per baris)"><textarea className={input} rows={7} value={s.terms} onChange={(e) => set('terms', e.target.value)} /></L>
            <L label="Informasi garansi"><textarea className={input} rows={7} value={s.warranty_info} onChange={(e) => set('warranty_info', e.target.value)} /></L>
          </div>
          <p className="text-sm font-extrabold">FAQ</p>
          {s.faq.map((f: FaqItem, i) => (
            <div key={i} className="grid gap-2 rounded-2xl bg-cream p-3 sm:grid-cols-[1fr_2fr_auto]">
              <input className={input} placeholder="Pertanyaan" value={f.q} onChange={(e) => set('faq', s.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
              <textarea className={input} rows={2} placeholder="Jawaban" value={f.a} onChange={(e) => set('faq', s.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
              <button aria-label="Hapus FAQ" className={btn.ghost} onClick={() => set('faq', s.faq.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
            </div>
          ))}
          <button className={btn.ghost} onClick={() => set('faq', [...s.faq, { q: '', a: '' }])}><Plus size={16} /> Tambah FAQ</button>
        </Section>
      </div>

      <div className="sticky bottom-4 mt-6 flex justify-end">
        <button className={cn(btn.primary, 'shadow-soft')} onClick={() => save()} disabled={saving}><Save size={18} /> {saving ? 'Menyimpan…' : 'Simpan semua'}</button>
      </div>

    </div>
  );
}
