'use client';
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn, errMsg } from '@/lib/format';
import type { AdminRole } from '@/lib/types';
import { PageHead, RequireRole, useAdmin } from '@/components/admin/AdminShell';
import { must, useLive } from '@/components/admin/hooks';
import { Skeleton, btn, input } from '@/components/ui';
import { useToast } from '@/components/Toast';

interface A { user_id: string; email: string; display_name: string; role: AdminRole; is_active: boolean; can_view_secrets: boolean }

export default function AdminsPage() { return <RequireRole min="admin"><Admins /></RequireRole>; }

function Admins() {
  const sb = supabaseBrowser();
  const toast = useToast();
  const { can, profile } = useAdmin();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<AdminRole>('staff');
  const { data, loading, reload } = useLive<A[]>(() => must(sb.rpc('owner_list_admins')) as Promise<A[]>, []);

  const upsert = async (e: string, r: AdminRole, active: boolean, n?: string, secrets = false) => {
    const { error } = await sb.rpc('owner_set_admin_v2', { p_email: e, p_role: r, p_active: active, p_display_name: n ?? null, p_can_view_secrets: secrets });
    if (error) { toast(errMsg(error), 'error'); return; }
    toast('Admin diperbarui'); reload();
  };

  return (
    <div>
      <PageHead title="Akun admin" desc="Role: staff (pesanan & antrean), admin (+ katalog, outlet, harga, promo, laporan), owner (+ kelola admin, harga referensi, semua data sensitif). Centang “Data sensitif” untuk akses Brand Information, Pass, dan Wi-Fi." />
      {can('owner') && (
        <form className="mb-5 grid gap-2 rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft sm:grid-cols-[2fr_1fr_1fr_auto]"
          onSubmit={(e) => { e.preventDefault(); if (email.includes('@')) { upsert(email, role, true, name); setEmail(''); setName(''); } }}>
          <input className={input} type="email" placeholder="Email akun (sudah terdaftar di Supabase Auth)" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={input} placeholder="Nama tampilan" value={name} onChange={(e) => setName(e.target.value)} />
          <select className={input} value={role} onChange={(e) => setRole(e.target.value as AdminRole)}><option value="staff">staff</option><option value="admin">admin</option><option value="owner">owner</option></select>
          <button className={btn.primary}><UserPlus size={16} /> Tambah</button>
          <p className="text-xs text-plum-soft sm:col-span-4">Buat akunnya dulu di Supabase → Authentication → Users (Add user, isi password kuat), lalu tambahkan email-nya di sini.</p>
        </form>
      )}
      {loading && !data ? <Skeleton className="h-40" /> : (
        <ul className="space-y-2">
          {data?.map((a) => (
            <li key={a.user_id} className={cn('flex flex-wrap items-center gap-3 rounded-3xl bg-white p-4 shadow-soft ring-1 ring-lav-soft', !a.is_active && 'opacity-60')}>
              <div className="min-w-0 flex-1"><p className="font-black">{a.display_name}{a.user_id === profile.user_id && ' (kamu)'}</p><p className="text-sm text-plum-soft">{a.email}</p></div>
              {can('owner') && a.user_id !== profile.user_id ? (
                <>
                  <select aria-label="Role" className="rounded-xl border border-lav-soft px-2 py-1.5 text-sm font-bold" value={a.role} onChange={(e) => upsert(a.email, e.target.value as AdminRole, a.is_active, undefined, a.can_view_secrets)}>
                    <option value="staff">staff</option><option value="admin">admin</option><option value="owner">owner</option>
                  </select>
                  <label className="flex items-center gap-1 text-sm font-bold"><input type="checkbox" className="accent-pink-deep" checked={a.is_active} onChange={() => upsert(a.email, a.role, !a.is_active, undefined, a.can_view_secrets)} /> Aktif</label>
                  <label className="flex items-center gap-1 text-sm font-bold" title="Brand Information, Pass, Wi-Fi"><input type="checkbox" className="accent-pink-deep" disabled={a.role === 'owner'} checked={a.role === 'owner' || a.can_view_secrets} onChange={() => upsert(a.email, a.role, a.is_active, undefined, !a.can_view_secrets)} /> Data sensitif</label>
                </>
              ) : <span className="rounded-full bg-lav-soft px-3 py-1 text-sm font-black">{a.role}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
