'use client';
import { useState } from 'react';
import { Copy, Eye, EyeOff, History, Pencil, Plus, TimerOff } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg, fmtDate } from '@/lib/format';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { BrandSelect, OutletSelect, selCls, useBrandsOutlets } from '@/components/admin/BrandOutletFilter';
import { ActivityHistory } from '@/components/admin/ActivityHistory';
import { EmptyState, Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface W { id?: string; outlet_id: string; brand_id?: string | null; valid_date: string; valid_until: string | null; show_to_customers: boolean; ssid: string | null; password: string; is_active: boolean; notes: string | null }
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/** Kopi Kenangan: berlaku 30 hari (hari mulai + 29) dan tampil ke pemesan secara bawaan. */
const DEFAULT_DAYS = 30;

export default function WifiPage() { return <RequireRole min="admin" secret><Wifi /></RequireRole>; }

function Wifi() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { brands, outlets } = useBrandsOutlets();
  const kk = brands.find((b) => b.slug === 'kopi-kenangan');
  const [brand, setBrand] = useState('');
  const [outlet, setOutlet] = useState('');
  const [mode, setMode] = useState<'today' | 'all'>('today');
  const [d, setD] = useState<W | null>(null);
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [hist, setHist] = useState<W | null>(null);
  const brandId = brand || kk?.id || '';

  const { data, loading, reload } = useLive(async () => {
    let q = sb.from('wifi_passwords').select('*').order('valid_date', { ascending: false }).limit(300);
    if (brandId) q = q.eq('brand_id', brandId);
    if (outlet) q = q.eq('outlet_id', outlet);
    if (mode === 'today') q = q.lte('valid_date', today()).gte('valid_until', today());
    return (await must(q)) as W[];
  }, [], [brandId, outlet, mode]);

  const save = async () => {
    if (!d) return;
    if (!d.outlet_id || !d.valid_date || !d.password.trim()) return toast('Outlet, tanggal, dan password wajib diisi', 'error');
    const until = d.valid_until || d.valid_date;
    if (until < d.valid_date) return toast('Tanggal "berlaku sampai" tidak boleh sebelum tanggal mulai', 'error');
    const row = { outlet_id: d.outlet_id, valid_date: d.valid_date, valid_until: until, show_to_customers: d.show_to_customers, ssid: d.ssid?.trim() || null, password: d.password.trim(), is_active: d.is_active, notes: d.notes?.trim() || null };
    const r = d.id ? await sb.from('wifi_passwords').update(row).eq('id', d.id) : await sb.from('wifi_passwords').insert(row);
    if (r.error) return toast(/tumpang tindih|wifi_active_uq|duplicate/.test(r.error.message) ? 'Sudah ada password aktif yang tanggalnya tumpang tindih untuk outlet ini. Nonaktifkan atau ubah yang lama dulu.' : errMsg(r.error), 'error');
    toast('Password Wi-Fi disimpan'); setD(null); reload();
  };
  const toggle = async (w: W) => { const r = await sb.from('wifi_passwords').update({ is_active: !w.is_active }).eq('id', w.id!); if (r.error) toast(errMsg(r.error), 'error'); else reload(); };
  const expire = async () => { const { data, error } = await sb.rpc('deactivate_expired_secrets'); if (error) toast(errMsg(error), 'error'); else { toast(`${(data as { wifi: number }).wifi} password lama dinonaktifkan`); reload(); } };
  const oName = (id: string) => { const o = outlets.find((x) => x.id === id); return o ? `${o.name} — ${o.city}` : id; };

  return (
    <div>
      <PageHead title="Daily Wi-Fi Password" desc="Rentang berlaku per outlet (Kopi Kenangan bawaan 30 hari), tidak boleh tumpang tindih. Hanya untuk admin berwenang."
        action={<div className="flex gap-2"><button className={btn.soft} onClick={expire}><TimerOff size={16} /> Nonaktifkan yang kedaluwarsa</button>
          <button className={btn.primary} onClick={() => setD({ outlet_id: outlet || outlets.find((o) => o.brand_id === brandId)?.id || '', valid_date: today(), valid_until: addDays(today(), DEFAULT_DAYS - 1), show_to_customers: true, ssid: '', password: '', is_active: true, notes: '' })}><Plus size={18} /> Tambah</button></div>} />
      <div className="sticker mb-4 flex flex-wrap items-center gap-2 p-3">
        <BrandSelect brands={brands} value={brandId} onChange={(v) => { setBrand(v); setOutlet(''); }} all={null} />
        <OutletSelect outlets={outlets} brandId={brandId} value={outlet} onChange={setOutlet} />
        <div className="flex gap-1">{(['today', 'all'] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={cn('rounded-full border-2 border-plum px-4 py-1.5 text-sm font-extrabold', mode === m ? 'bg-pink shadow-pop' : 'bg-cream')}>{m === 'today' ? 'Aktif hari ini' : 'Riwayat'}</button>)}</div>
        <span className={selCls + ' hidden'} />
      </div>
      {loading && !data ? <Skeleton className="h-60" /> : !data?.length ? <EmptyState title={mode === 'today' ? 'Belum ada password untuk hari ini' : 'Belum ada riwayat'} /> : (
        <div className="sticker overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b-[2.5px] border-plum bg-lav text-left text-xs uppercase"><tr><th className="p-3">Berlaku</th><th className="p-3">Outlet</th><th className="p-3">SSID</th><th className="p-3">Password</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
            <tbody className="divide-y-2 divide-dashed divide-plum/20">
              {data.map((w) => {
                const until = w.valid_until ?? w.valid_date; const expired = until < today();
                return (
                  <tr key={w.id} className={cn((!w.is_active || expired) && 'opacity-60')}>
                    <td className="p-3 font-bold">{w.valid_date === until ? fmtDate(w.valid_date) : `${fmtDate(w.valid_date)} – ${fmtDate(until)}`}</td>
                    <td className="p-3">{oName(w.outlet_id)}</td>
                    <td className="p-3">{w.ssid ?? '-'}</td>
                    <td className="p-3"><span className="font-mono">{reveal[w.id!] ? w.password : '••••••••'}</span>
                      <button aria-label="Tampilkan" className="ml-2 align-middle" onClick={() => setReveal((r) => ({ ...r, [w.id!]: !r[w.id!] }))}>{reveal[w.id!] ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                      <button aria-label="Salin" className="ml-1 align-middle" onClick={() => navigator.clipboard?.writeText(w.password).then(() => toast('Disalin'))}><Copy size={14} /></button>
                      {w.notes && <div className="text-xs text-plum-soft">{w.notes}</div>}</td>
                    <td className="p-3"><span className={cn('rounded-full border-2 border-plum px-2 py-0.5 text-xs font-black', w.is_active && !expired ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100')}>{expired ? 'Kedaluwarsa' : w.is_active ? 'Aktif' : 'Nonaktif'}</span>{w.show_to_customers && <div className="mt-1 text-[11px] font-bold text-plum-soft">Tampil ke pemesan</div>}</td>
                    <td className="whitespace-nowrap p-3">
                      <button aria-label="Edit" className="chip-ink mr-1 p-1.5" onClick={() => setD({ ...w })}><Pencil size={14} /></button>
                      <button className="chip-ink mr-1 px-2 py-1 text-xs" onClick={() => toggle(w)}>{w.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                      <button aria-label="Riwayat" className="chip-ink p-1.5" onClick={() => setHist(w)}><History size={14} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!d} onClose={() => setD(null)} title={d?.id ? 'Ubah password Wi-Fi' : 'Tambah password Wi-Fi'}>
        {d && (
          <div className="space-y-3">
            <label className="block text-sm font-extrabold">Outlet<div className="mt-1"><OutletSelect outlets={outlets} brandId={brandId} value={d.outlet_id} onChange={(v) => setD({ ...d, outlet_id: v })} all={null} /></div></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-extrabold">Berlaku mulai<input type="date" className={cn(input, 'mt-1')} value={d.valid_date} onChange={(e) => { const v = e.target.value; setD({ ...d, valid_date: v, valid_until: !d.id && v ? addDays(v, DEFAULT_DAYS - 1) : d.valid_until }); }} /></label>
              <label className="block text-sm font-extrabold">Berlaku sampai<input type="date" min={d.valid_date} className={cn(input, 'mt-1')} value={d.valid_until ?? d.valid_date} onChange={(e) => setD({ ...d, valid_until: e.target.value })} /></label>
            </div>
            <div className="flex flex-wrap gap-1.5">{[1, 7, 30].map((n) => <button key={n} type="button" className="chip-ink px-2.5 py-1 text-xs" onClick={() => setD({ ...d, valid_until: addDays(d.valid_date, n - 1) })}>{n === 1 ? '1 hari' : `${n} hari`}</button>)}</div>
            <label className="block text-sm font-extrabold">Nama Wi-Fi (SSID)<input className={cn(input, 'mt-1')} value={d.ssid ?? ''} onChange={(e) => setD({ ...d, ssid: e.target.value })} /></label>
            <label className="block text-sm font-extrabold">Password<input className={cn(input, 'mt-1 font-mono')} value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} autoComplete="off" /></label>
            <label className="block text-sm font-extrabold">Catatan<input className={cn(input, 'mt-1')} value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value })} /></label>
            <label className="flex items-start gap-2 text-sm font-bold"><input type="checkbox" className="mt-1 accent-pink-deep" checked={d.show_to_customers} onChange={(e) => setD({ ...d, show_to_customers: e.target.checked })} /><span>Tampilkan ke pelanggan yang memesan<span className="block text-xs font-normal text-plum-soft">Muncul di halaman pesanan (kode + 4 digit WA) hanya setelah pesanan pickup diterima/dibayar dan selama masa berlaku. Siapa pun yang memesan bisa melihatnya.</span></span></label>
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={d.is_active} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Aktif</label>
            <div className="flex justify-end gap-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>
      <ActivityHistory table="wifi_passwords" recordId={hist?.id ?? null} title={hist ? `${oName(hist.outlet_id)} · ${hist.valid_date}` : ''} onClose={() => setHist(null)} />
    </div>
  );
}
