'use client';
import { useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { errMsg } from '@/lib/format';
import { useToast } from '../Toast';
import { btn, input } from '../ui';

/** Unggah satu file gambar ke Storage (bucket public-assets); mengembalikan URL publik atau melempar Error berisi pesan. */
export async function uploadImage(f: File, folder: string): Promise<string> {
  if (!f.type.startsWith('image/')) throw new Error('File harus gambar');
  if (f.size > 5 * 1024 * 1024) throw new Error('Maksimal 5 MB');
  const ext = f.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const sb = supabaseBrowser();
  const { error } = await sb.storage.from('public-assets').upload(path, f, { cacheControl: '3600', upsert: false, contentType: f.type });
  if (error) throw new Error(errMsg(error));
  return sb.storage.from('public-assets').getPublicUrl(path).data.publicUrl;
}

/** Unggah gambar ke Supabase Storage (bucket public-assets) atau tempel URL. */
export function ImageUpload({ value, onChange, folder, label = 'Gambar' }: { value: string | null; onChange: (url: string | null) => void; folder: string; label?: string }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  const upload = async (f: File) => {
    setBusy(true);
    try { onChange(await uploadImage(f, folder)); toast('Gambar terunggah'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Gagal mengunggah', 'error'); }
    setBusy(false);
  };

  return (
    <div>
      <span className="mb-1 block text-sm font-extrabold">{label}</span>
      <div className="flex items-start gap-3">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-lav-soft ring-1 ring-lav">
          {value ? <img src={value} alt="Preview" className="h-full w-full object-cover" /> : <ImagePlus className="text-plum-soft" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.soft} disabled={busy} onClick={() => fileRef.current?.click()}><ImagePlus size={16} /> {busy ? 'Mengunggah…' : value ? 'Ganti' : 'Unggah'}</button>
          <button type="button" className={btn.ghost} onClick={() => setShowUrl((s) => !s)}><Link2 size={16} /> URL</button>
          {value && <button type="button" className={btn.ghost} onClick={() => onChange(null)}><Trash2 size={16} /> Hapus</button>}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
        </div>
      </div>
      {showUrl && <input className={`${input} mt-2`} placeholder="https://…" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />}
    </div>
  );
}
