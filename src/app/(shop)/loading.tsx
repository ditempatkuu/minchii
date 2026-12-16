// Tampil langsung saat pindah halaman (mis. klik brand), sementara data outlet dimuat.
export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-6xl flex-col items-center justify-center gap-4 px-4 py-16 text-center" role="status" aria-live="polite">
      <span className="h-12 w-12 animate-spin rounded-full border-4 border-plum border-t-transparent" aria-hidden="true" />
      <p className="hand text-2xl text-plum">Sebentar ya, lagi memuat…</p>
    </div>
  );
}
