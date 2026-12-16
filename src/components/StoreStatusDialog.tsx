'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, Radio, Store } from 'lucide-react';
import type { StoreSettings, StoreStatus } from '@/lib/types';
import { Mascot } from './Mascot';
import { Logo } from './Shell';
import { btn } from './ui';

const WELCOME = 'minchii_welcome_seen';
const seenKey = (open: boolean) => `minchii_status_seen_${open ? 'open' : 'closed'}`;
const REASON: Record<string, string> = { manual: 'Toko ditutup oleh admin.', libur: 'Hari ini libur.', di_luar_jam: 'Saat ini di luar jam operasional.' };

/** Popup status toko (buka / tutup). Tampil sekali per sesi untuk tiap status, setelah popup selamat datang selesai. */
export function StoreStatusDialog({ status, settings }: { status: StoreStatus | null; settings: StoreSettings | null }) {
  const isOpen = !!status?.is_open;
  const [show, setShow] = useState(false);
  const router = useRouter();
  const first = useRef<HTMLButtonElement | HTMLAnchorElement>(null);

  useEffect(() => {
    if (!status) return;
    const tryShow = () => { try { if (!sessionStorage.getItem(seenKey(isOpen))) setShow(true); } catch { setShow(true); } };
    let welcomeDone = true;
    try { welcomeDone = !!sessionStorage.getItem(WELCOME); } catch { /* abaikan */ }
    if (welcomeDone) { tryShow(); return; }
    window.addEventListener('minchii:welcome-closed', tryShow, { once: true });
    return () => window.removeEventListener('minchii:welcome-closed', tryShow);
  }, [isOpen, status]);

  useEffect(() => { if (show) first.current?.focus(); }, [show]);
  const close = (toShop = false) => {
    try { sessionStorage.setItem(seenKey(isOpen), '1'); } catch { /* abaikan */ }
    setShow(false);
    if (toShop) router.push('/brand');
  };
  useEffect(() => {
    if (!show) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!show || !status) return null;
  const wa = settings?.whatsapp ?? '6285808441572';
  const hours = status.today && !status.today.closed && status.today.open ? `${status.today.open}–${status.today.close} WIB` : null;
  const reason = settings?.close_reason?.trim() || (status.reason ? REASON[status.reason] : null);
  const channel = settings?.whatsapp_channel_url || null;
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-plum/60 p-4 backdrop-blur-sm" onClick={() => close(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="status-title" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[2rem] border-[2.5px] border-plum bg-cream p-6 text-center shadow-ink">
        <div className="mx-auto flex flex-col items-center gap-1">
          <Mascot size={96} sleep={!isOpen} />
          <Logo />
        </div>
        <h2 id="status-title" className="mt-3 font-display text-2xl font-extrabold text-plum">{isOpen ? 'Kami sedang buka!' : 'Kami sedang tutup'}</h2>
        {isOpen ? (
          <p className="mt-2 text-sm text-plum-soft">Yuk pilih outlet dan menu favoritmu.{hours ? ` Jam operasional hari ini ${hours}.` : ''}</p>
        ) : (
          <>
            {reason && (
              <p className="mt-3 rounded-2xl border-2 border-plum/40 bg-butter px-3 py-2 text-sm font-bold text-plum"><span className="block text-[11px] font-black uppercase tracking-wider opacity-70">Alasan tutup</span>{reason}</p>
            )}
            <p className="mt-2 text-sm text-plum-soft">Info buka dan tutup dikabarkan {channel ? 'di Saluran WhatsApp' : 'lewat WhatsApp admin'}.{hours ? ` Jam operasional hari ini ${hours}.` : ''} Kamu tetap bisa lihat menu dulu.</p>
          </>
        )}
        <div className="mt-5 space-y-2.5">
          {!isOpen && channel && (
            <a ref={first as React.RefObject<HTMLAnchorElement>} className={`${btn.primary} w-full !bg-emerald-400`} href={channel} target="_blank" rel="noopener noreferrer"><Radio className="h-5 w-5" aria-hidden /> Gabung Saluran WhatsApp</a>
          )}
          {isOpen ? (
            <button ref={first as React.RefObject<HTMLButtonElement>} type="button" className={`${btn.primary} w-full`} onClick={() => close(true)}><Store className="h-5 w-5" aria-hidden /> Mulai pesan</button>
          ) : (
            <a ref={channel ? undefined : (first as React.RefObject<HTMLAnchorElement>)} className={channel ? `${btn.soft} w-full` : `${btn.primary} w-full`} href={`https://wa.me/${wa}?text=${encodeURIComponent('Halo admin MINCHII, kapan toko buka?')}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-5 w-5" aria-hidden /> Hubungi admin</a>
          )}
          <button type="button" className={`${btn.soft} w-full`} onClick={() => close(false)}>{isOpen ? 'Nanti dulu' : 'Lihat menu dulu'}</button>
        </div>
      </div>
    </div>
  );
}
