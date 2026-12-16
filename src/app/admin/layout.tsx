import type { Metadata } from 'next';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import { SetupNotice } from '@/components/SetupNotice';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  if (!hasSupabaseEnv) return <SetupNotice />;
  return <div className="min-h-screen">{children}</div>;
}
