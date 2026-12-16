'use client';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { btn } from '../ui';

export function LogoutButton({ className = btn.soft }: { className?: string }) {
  const router = useRouter();
  return (
    <button className={className} onClick={async () => { await supabaseBrowser().auth.signOut(); router.replace('/admin/login'); router.refresh(); }}>
      <LogOut size={16} /> Keluar
    </button>
  );
}
