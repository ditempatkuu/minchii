'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Store, Search, ShoppingBag, Ticket, ChevronRight, Radio } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { cn, rupiah } from '@/lib/format';
import type { Brand, StoreSettings, StoreStatus } from '@/lib/types';
import { ThemeToggle } from './ThemeToggle';
import { SideMenu } from './SideMenu';

const NAV = [
  { href: '/', label: 'Beranda', icon: Home },
  { href: '/brand', label: 'Brand', icon: Store },
  { href: '/cari', label: 'Cari', icon: Search },
  { href: '/keranjang', label: 'Keranjang', icon: ShoppingBag },
  { href: '/lacak', label: 'Pesananku', icon: Ticket },
];
const MAIN_NAV = NAV.filter((n) => n.href !== '/keranjang'); // keranjang ada di pojok kanan atas
const isActive = (path: string, href: string) => (href === '/' ? path === '/' : path.startsWith(href));

export function StorePill({ status, compact = false }: { status: StoreStatus | null; compact?: boolean }) {
  const open = !!status?.is_open;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border-2 border-plum px-3 py-1 text-xs font-black tracking-wide', open ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700')}>
      <span className={cn('h-2 w-2 rounded-full', open ? 'animate-pulse bg-emerald-500' : 'bg-red-500')} />
      {open ? 'OPEN' : 'CLOSED'}
      {!compact && status?.today && !status.today.closed && status.today.open && <span className="font-bold opacity-70">· {status.today.open}–{status.today.close}</span>}
    </span>
  );
}

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className={cn('title-pop', size === 'lg' ? 'text-5xl sm:text-7xl' : 'text-2xl')} style={size === 'md' ? { WebkitTextStroke: '2px rgb(var(--ink))', textShadow: '2px 2px 0 rgb(var(--ink))' } : undefined}>
      MINCHII
    </span>
  );
}

/** Ikon Instagram (lucide versi ini tidak menyediakannya). */
export function InstagramIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" />
    </svg>
  );
}

export function Header({ status, instagram, brands = [], settings = null }: { status: StoreStatus | null; instagram?: string | null; brands?: Brand[]; settings?: StoreSettings | null }) {
  const path = usePathname();
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b-[2.5px] border-plum bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-2.5">
          <SideMenu brands={brands} settings={settings} />
          <Link href="/" aria-label="MINCHII beranda"><Logo /></Link>
        </div>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
          {MAIN_NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-label={label} title={label} className={cn('flex h-10 w-12 items-center justify-center rounded-full transition', isActive(path, href) ? 'border-2 border-plum bg-pink-soft' : 'text-plum-soft hover:bg-pink-soft/60')}>
              <Icon size={20} />
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <StorePill status={status} compact />
          {settings?.whatsapp_channel_url && (
            <a href={settings.whatsapp_channel_url} target="_blank" rel="noopener noreferrer" aria-label="Saluran WhatsApp" title="Saluran WhatsApp"
              className="hidden h-10 w-10 items-center justify-center rounded-full border-2 border-plum bg-cream shadow-pop transition hover:bg-pink-soft sm:flex"><Radio size={18} /></a>
          )}
          <a href={`https://instagram.com/${instagram || 'wwdiaaarc'}`} target="_blank" rel="noopener noreferrer" aria-label="Instagram MINCHII" title="Instagram"
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-plum bg-cream shadow-pop transition hover:bg-pink-soft sm:h-10 sm:w-10"><InstagramIcon /></a>
          <ThemeToggle />
          <Link href="/keranjang" aria-label={count > 0 ? `Keranjang, ${count} item` : 'Keranjang'} title="Keranjang"
            className={cn('relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-plum shadow-pop sm:h-10 sm:w-10 transition hover:bg-pink-soft', isActive(path, '/keranjang') ? 'bg-pink-soft' : 'bg-cream')}>
            <ShoppingBag size={18} />
            {count > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-[20px] rounded-full border-2 border-plum bg-pink-deep px-1 text-center text-[11px] font-black text-white">{count > 99 ? '99+' : count}</span>}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = usePathname();
  if (path.startsWith('/checkout')) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t-[2.5px] border-plum bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Navigasi bawah">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {MAIN_NAV.map(({ href, label, icon: Icon }) => {
          const on = isActive(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-label={label} aria-current={on ? 'page' : undefined} className={cn('relative flex items-center justify-center py-2.5', on ? 'text-pink-ink' : 'text-plum-soft')}>
                <span className={cn('flex h-8 w-12 items-center justify-center rounded-full transition', on && 'border-2 border-plum bg-pink-soft')}><Icon size={20} /></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function FloatingCart() {
  const path = usePathname();
  const { count, estTotal, ready } = useCart();
  if (!ready || count === 0 || ['/keranjang', '/checkout', '/pesanan'].some((p) => path.startsWith(p))) return null;
  return (
    <Link href="/keranjang" className="fixed inset-x-3 bottom-[78px] z-40 mx-auto flex max-w-md items-center justify-between rounded-full border-[2.5px] border-plum bg-pink px-5 py-3 font-extrabold text-plum shadow-ink animate-slideup md:bottom-6 md:left-auto md:right-6 md:mx-0 md:w-80">
      <span className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-plum bg-cream"><ShoppingBag size={16} /></span>{count} item · {rupiah(estTotal)}</span>
      <span className="flex items-center font-black">Lihat <ChevronRight size={18} /></span>
    </Link>
  );
}
