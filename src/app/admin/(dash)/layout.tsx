import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { AdminShell } from '@/components/admin/AdminShell';
import { LogoutButton } from '@/components/admin/LogoutButton';
import type { AdminRole } from '@/lib/types';

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/admin/login');
  const { data: profile } = await sb.rpc('my_admin_profile');
  if (!profile) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-black">Akses ditolak</h1>
        <p className="text-plum-soft">Akun <b>{user.email}</b> tidak terdaftar sebagai admin aktif.</p>
        <LogoutButton />
      </main>
    );
  }
  const p = profile as { user_id: string; display_name: string; role: AdminRole; can_view_secrets: boolean };
  return <AdminShell profile={{ ...p, can_view_secrets: !!p.can_view_secrets, email: user.email ?? '' }}>{children}</AdminShell>;
}
