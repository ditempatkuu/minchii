'use client';
import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg } from '@/lib/format';
import type { Brand } from '@/lib/types';
import { PageHead, RequireRole } from '@/components/admin/AdminShell';
import { ImageUpload } from '@/components/admin/ImageUpload';
import { must, useLive } from '@/components/admin/hooks';
import { BrandMark } from '@/components/BrandMark';
import { Modal, Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

type D = Partial<Brand> & { name: string; slug: string; queue_prefix: string; color: string };

export default function BrandAdminPage() { return <RequireRole min="admin"><Brands /></RequireRole>; }

function Brands() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const [d, setD] = useState<D | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, reload } = useLive(async () => (await must(sb.from('brands').select('*').order('sort_order'))) as Brand[], ['brands']);

  const usedPrefixes = new Set((data ?? []).filter((b) => b.id !== d?.id).map((b) => b.queue_prefix));
  const save = async () => {
    if (!d) return;
    const slug = d.slug.trim().toLowerCase();
    if (d.name.trim().length < 2) return toast('Nama brand minimal 2 karakter', 'error');
    if (!/^[a-z0-9-]{2,40}$/.test(slug)) return toast('Slug hanya huruf kecil, angka, dan tanda -', 'error');
    if (!/^[A-Z]$/.test(d.queue_prefix)) return toast('Prefix antrean harus 1 huruf A–Z', 'error');
    if (usedPrefixes.has(d.queue_prefix)) return toast('Prefix antrean sudah dipakai brand lain', 'error');
    setBusy(true);
    const row = {
      name: d.name.trim(), slug, short_name: d.short_name?.trim() || null, tagline: d.tagline?.trim() || null, description: d.description?.trim() || null,
      logo_url: d.logo_url || null, banner_url: d.banner_url || null, color: d.color.toUpperCase(), queue_prefix: d.queue_prefix,
      is_active: d.is_active ?? true, is_available: d.is_available ?? true, price_cap_enabled: d.price_cap_enabled ?? false, sort_order: d.sort_order ?? 0,
    };
    const r = d.id ? await sb.from('brands').update(row).eq('id', d.id) : await sb.from('brands').insert(row);
    setBusy(false);
    if (r.error) return toast(errMsg(r.error), 'error');
    toast(d.id ? 'Brand diperbarui' : 'Brand ditambahkan — jangan lupa tambah varian & lokasi pickup'); setD(null); reload();
  };
  const freePrefix = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((c) => !usedPrefixes.has(c)) ?? 'Z';

  return (
    <div>
      <PageHead title="Manajemen brand" desc="Nama, logo, banner, deskripsi, dan status brand."
        action={<button className={btn.primary} onClick={() => setD({ name: '', slug: '', queue_prefix: freePrefix, color: '#F7B8D0', is_active: true, is_available: true, sort_order: (data?.length ?? 0) + 1 })}><Plus size={18} /> Brand baru</button>} />
      {loading && !data ? <Skeleton className="h-64" /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data?.map((b) => (
            <div key={b.id} className={cn('flex items-center gap-3 rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft', !b.is_active && 'opacity-60')}>
              <BrandMark brand={b} size={52} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-black">{b.name} <span className="text-xs text-plum-soft">/{b.slug}</span></p>
                <p className="text-xs font-bold text-plum-soft">Antrean {b.queue_prefix} · {b.is_active ? 'tampil' : 'disembunyikan'} · {b.is_available ? 'menerima pesanan' : 'tidak menerima'}{b.price_cap_enabled ? ' · batas harga' : ''}</p>
              </div>
              <button aria-label={`Edit ${b.name}`} onClick={() => setD({ ...b })} className="rounded-full p-2 hover:bg-lav-soft"><Pencil size={16} /></button>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!d} onClose={() => setD(null)} title={d?.id ? `Edit ${d.name}` : 'Brand baru'} wide>
        {d && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="mb-1 block text-sm font-extrabold">Nama brand</span><input className={input} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value, slug: d.id ? d.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Slug URL</span><input className={input} value={d.slug} onChange={(e) => setD({ ...d, slug: e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Nama pendek</span><input className={input} value={d.short_name ?? ''} onChange={(e) => setD({ ...d, short_name: e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Tagline</span><input className={input} value={d.tagline ?? ''} onChange={(e) => setD({ ...d, tagline: e.target.value })} /></label>
            <label className="sm:col-span-2"><span className="mb-1 block text-sm font-extrabold">Deskripsi</span><textarea className={input} rows={2} value={d.description ?? ''} onChange={(e) => setD({ ...d, description: e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Warna brand</span><input type="color" className="h-11 w-full rounded-2xl" value={d.color} onChange={(e) => setD({ ...d, color: e.target.value })} /></label>
            <label><span className="mb-1 block text-sm font-extrabold">Prefix antrean (1 huruf)</span><input className={input} maxLength={1} value={d.queue_prefix} onChange={(e) => setD({ ...d, queue_prefix: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} /></label>
            <ImageUpload value={d.logo_url ?? null} onChange={(u) => setD({ ...d, logo_url: u })} folder="brands" label="Logo" />
            <ImageUpload value={d.banner_url ?? null} onChange={(u) => setD({ ...d, banner_url: u })} folder="brands" label="Banner" />
            <p className="text-xs text-plum-soft sm:col-span-2">Gunakan logo/banner hanya jika kamu memiliki izin dari pemilik brand. Tanpa logo, website menampilkan monogram berwarna.</p>
            <label><span className="mb-1 block text-sm font-extrabold">Urutan</span><input type="number" className={input} value={d.sort_order ?? 0} onChange={(e) => setD({ ...d, sort_order: +e.target.value })} /></label>
            <div className="space-y-2 pt-6">
              {([['is_active', 'Tampilkan di website'], ['is_available', 'Menerima pesanan'], ['price_cap_enabled', 'Aktifkan batas harga (harga ≤ referensi)']] as const).map(([k, l]) => (
                <label key={k} className="flex items-center gap-2 font-bold"><input type="checkbox" className="accent-pink-deep" checked={!!d[k]} onChange={(e) => setD({ ...d, [k]: e.target.checked })} /> {l}</label>
              ))}
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2"><button className={btn.soft} onClick={() => setD(null)}>Batal</button><button className={btn.primary} disabled={busy} onClick={save}>Simpan</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
