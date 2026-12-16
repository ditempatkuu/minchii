'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, MapPin } from 'lucide-react';
import { Mascot } from './Mascot';
import { Logo } from './Shell';
import { btn } from './ui';

const SEEN = 'minchii_welcome_seen';
const POINTS = [
  'Isi Nama Pemesan dan nomor WhatsApp sebelum checkout',
  'Jangan bayar sebelum pesanan dikonfirmasi admin lebih dulu',
  'Pesanan dipisah per outlet, jadi tiap outlet punya nomor antrean sendiri',
];

/** Popup selamat datang: tampil sekali per sesi browser di halaman toko. */
export function WelcomeDialog({ mascotUrl }: { mascotUrl?: string | null }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try { if (!sessionStorage.getItem(SEEN)) setOpen(true); } catch { setOpen(true); }
  }, []);
  useEffect(() => { if (open) btnRef.current?.focus(); }, [open]);

  const close = (toOutlet: boolean) => {
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* abaikan */ }
    setOpen(false);
    window.dispatchEvent(new Event('minchii:welcome-closed'));
    if (toOutlet) router.push('/brand');
  };

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-plum/60 p-4 backdrop-blur-sm" onClick={() => close(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="welcome-title" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[2rem] border-[2.5px] border-plum bg-cream p-6 text-center shadow-ink">
        <div className="mx-auto flex flex-col items-center gap-1">
          <Mascot size={84} imageUrl={mascotUrl} />
          <Logo />
        </div>
        <h2 id="welcome-title" className="mt-3 font-display text-2xl font-extrabold text-plum">Selamat datang! Baca dulu ya</h2>
        <ul className="mt-4 space-y-3 rounded-2xl border-2 border-plum/30 bg-white/70 p-4 text-left">
          {POINTS.map((t) => (
            <li key={t} className="flex items-start gap-3 text-sm font-bold text-plum">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
              <span>{t}</span>
            </li>
          ))}
        </ul>
        <button ref={btnRef} type="button" className={`${btn.primary} mt-5 w-full`} onClick={() => close(true)}>
          Oke, pilih outlet dulu <MapPin className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
