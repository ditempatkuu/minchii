import { Mascot } from './Mascot';

export function SetupNotice() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream p-6">
      <div className="max-w-lg rounded-4xl bg-white p-8 text-center shadow-soft">
        <Mascot size={120} className="mx-auto" />
        <h1 className="mt-4 text-2xl font-black">Website belum terhubung ke database</h1>
        <p className="mt-2 text-plum-soft">
          Isi <code className="rounded bg-lav-soft px-1">NEXT_PUBLIC_SUPABASE_URL</code> dan{' '}
          <code className="rounded bg-lav-soft px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di file <code>.env.local</code> (lokal)
          atau Environment Variables di Vercel, lalu deploy ulang. Panduan lengkap ada di README.md.
        </p>
      </div>
    </main>
  );
}
