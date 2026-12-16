'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { cn } from '@/lib/format';
import { Mascot } from '@/components/Mascot';
import { btn, input } from '@/components/ui';

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') || '/admin';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@') || password.length < 6) { setError('Email / password tidak valid'); return; }
    setBusy(true);
    const sb = supabaseBrowser();
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setBusy(false); setError('Email atau password salah'); return; }
    const { data: prof } = await sb.rpc('my_admin_profile');
    if (!prof) {
      await sb.auth.signOut();
      setBusy(false);
      setError('Akun ini tidak memiliki akses admin.');
      return;
    }
    router.replace(next.startsWith('/admin') ? next : '/admin');
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm rounded-4xl bg-white p-7 shadow-soft ring-1 ring-lav-soft">
      <Mascot size={96} className="mx-auto" />
      <h1 className="mt-2 text-center text-2xl font-black">Admin minchii!</h1>
      <p className="text-center text-sm text-plum-soft">Masuk untuk mengelola pesanan & toko</p>
      <label className="mt-6 block">
        <span className="mb-1 block text-sm font-extrabold">Email</span>
        <input className={input} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm font-extrabold">Password</span>
        <input className={input} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {error && <p className="mt-3 rounded-2xl bg-red-50 p-2 text-center text-sm font-bold text-red-700" role="alert">{error}</p>}
      <button className={cn(btn.dark, 'mt-5 w-full')} disabled={busy}><Lock size={16} /> {busy ? 'Masuk…' : 'Masuk'}</button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-night via-night-2 to-night-3 p-4">
      <Suspense><LoginForm /></Suspense>
    </main>
  );
}
