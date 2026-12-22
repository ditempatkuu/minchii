'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HelpCircle, Home, MapPin, Menu, MessageCircle, Radio, ScrollText, Search, ShoppingBag, Store, Ticket, X } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { cn } from '@/lib/format';
import type { Brand, StoreSettings } from '@/lib/types';
import { BrandMark } from './BrandMark';
import { InstagramIcon, Logo } from './Shell';

type Item = { href: string; label: string; icon: React.ReactNode; external?: boolean; badge?: number };

/** Menu samping (laci) untuk mempermudah pindah brand & halaman. Dibuka dari tombol garis tiga di header. */
export function SideMenu({ brands, settings }: { brands: Brand[]; settings: StoreSettings | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const { count } = useCart();
  const closeRef = useRef<HTMLButtonElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    window.addEventListener('keydown', h);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, [open]);

  const wa = settings?.whatsapp ?? '6285808441572';
  const ig = settings?.instagram ?? 'wwdiaaarc';
  const main: Item[] = [
    { href: '/', label: 'Beranda', icon: <Home size={18} /> },
    { href: '/outlet-terdekat', label: 'Outlet terdekat', icon: <MapPin size={18} /> },
    { href: '/cari', label: 'Cari menu', icon: <Search size={18} /> },
    { href: '/keranjang', label: 'Keranjang', icon: <ShoppingBag size={18} />, badge: count },
    { href: '/lacak', label: 'Lacak Pesanan', icon: <Ticket size={18} /> },
  ];
  const help: Item[] = [
    { href: '/faq', label: 'Cara order & aturan harga', icon: <HelpCircle size={18} /> },
    { href: '/faq#syarat', label: 'Syarat & Ketentuan', icon: <ScrollText size={18} /> },
    { href: `https://wa.me/${wa}`, label: 'Hubungi admin', icon: <MessageCircle size={18} />, external: true },
  ];
  const social: Item[] = [
    ...(settings?.whatsapp_channel_url ? [{ href: settings.whatsapp_channel_url, label: 'Saluran WhatsApp', icon: <Radio size={18} />, external: true }] : []),
    { href: `https://instagram.com/${ig}`, label: `Instagram @${ig}`, icon: <InstagramIcon size={18} />, external: true },
  ];
  const brandNames = brands.map((b) => b.name).join(' & ');
  const row = 'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold transition';
  const render = (it: Item) => {
    const on = !it.external && (it.href === '/' ? path === '/' : path === it.href.split('#')[0] && !it.href.includes('#'));
    const content = (<>{it.icon}<span className="flex-1">{it.label}</span>{!!it.badge && <span className="rounded-full bg-pink-deep px-2 text-xs font-black text-white">{it.badge}</span>}</>);
    return it.external
      ? <a key={it.href} href={it.href} target="_blank" rel="noopener noreferrer" className={cn(row, 'text-plum-soft hover:bg-pink-soft/60')}>{content}</a>
      : <Link key={it.href} href={it.href} aria-current={on ? 'page' : undefined} className={cn(row, on ? 'border-2 border-plum bg-pink-soft text-plum' : 'text-plum-soft hover:bg-pink-soft/60')}>{content}</Link>;
  };

  return (
    <>
      <button ref={btnRef} type="button" aria-label="Buka menu" aria-expanded={open} aria-controls="side-menu" onClick={() => setOpen(true)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-plum bg-cream shadow-pop transition hover:bg-pink-soft sm:h-10 sm:w-10"><Menu size={18} /></button>
      {/* Dipasang langsung di <body>: header punya efek blur yang membuat menu "terjebak" setinggi header. */}
      {open && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[90]">
          <div className="absolute inset-0 bg-plum/50 backdrop-blur-[2px]" onClick={() => setOpen(false)} aria-hidden />
          <aside id="side-menu" role="dialog" aria-modal="true" aria-label="Menu utama"
            className="absolute inset-y-0 left-0 flex w-[19rem] max-w-[85vw] animate-slideup flex-col border-r-[2.5px] border-plum bg-cream shadow-ink">
            <div className="flex items-center justify-between border-b-2 border-dashed border-plum/30 px-4 py-3">
              <Logo />
              <button ref={closeRef} type="button" aria-label="Tutup menu" onClick={() => setOpen(false)} className="rounded-full border-2 border-plum bg-cream p-1.5 hover:bg-pink-soft"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
              <nav aria-label="Pilih brand">
                <p className="mb-1 px-3 text-[11px] font-black uppercase tracking-wider text-plum-soft">Order</p>
                {brands.map((b) => {
                  const on = path.startsWith(`/brand/${b.slug}`);
                  return (
                    <Link key={b.id} href={`/brand/${b.slug}`} aria-current={on ? 'page' : undefined}
                      className={cn(row, on ? 'border-2 border-plum bg-pink text-plum shadow-pop' : 'text-plum hover:bg-pink-soft/60')}>
                      <BrandMark brand={b} size={34} /><span className="flex-1">{b.name}</span>
                    </Link>
                  );
                })}
                <Link href="/brand" className={cn(row, 'text-plum-soft hover:bg-pink-soft/60')}><Store size={18} /><span className="flex-1">Semua brand</span></Link>
              </nav>
              <nav aria-label="Menu">{main.map(render)}</nav>
              <nav aria-label="Bantuan">
                <p className="mb-1 px-3 text-[11px] font-black uppercase tracking-wider text-plum-soft">Bantuan</p>
                {help.map(render)}
              </nav>
              <nav aria-label="Sosial media">
                <p className="mb-1 px-3 text-[11px] font-black uppercase tracking-wider text-plum-soft">Sosial media</p>
                {social.map(render)}
              </nav>
            </div>
            <p className="border-t-2 border-dashed border-plum/30 px-4 py-3 text-[11px] leading-snug text-plum-soft">
              © {new Date().getFullYear()} MINCHII · penyedia jasa order independen, bukan bagian resmi {brandNames || 'brand mana pun'}.
            </p>
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}
