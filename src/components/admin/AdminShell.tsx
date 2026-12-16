'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell, BookOpen, ClipboardList, Coffee, CreditCard, ExternalLink, KeyRound, LayoutDashboard, ListOrdered, MapPin, Menu, Percent,
  PiggyBank, Receipt, Settings, SlidersHorizontal, Store, Tags, Trophy, UserRound, Users, Wifi, X,
} from 'lucide-react';
import { channelName, supabaseBrowser } from '@/lib/supabase/client';
import { cn } from '@/lib/format';
import type { AdminRole } from '@/lib/types';
import { LogoutButton } from './LogoutButton';
import { ThemeToggle } from '../ThemeToggle';
import { useToast } from '../Toast';

export interface AdminProfile { user_id: string; display_name: string; role: AdminRole; email: string; can_view_secrets: boolean }
const RANK: Record<AdminRole, number> = { staff: 1, admin: 2, owner: 3 };
const Ctx = createContext<{ profile: AdminProfile; can: (r: AdminRole) => boolean } | null>(null);
export const useAdmin = () => useContext(Ctx)!;

type NavItem = { href: string; label: string; icon: typeof Store; min: AdminRole; secret?: boolean };
const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Operasional', items: [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, min: 'staff' },
    { href: '/admin/pesanan', label: 'Pesanan', icon: ClipboardList, min: 'staff' },
    { href: '/admin/antrean', label: 'Queue Management', icon: ListOrdered, min: 'staff' },
    { href: '/admin/customer', label: 'Customer', icon: UserRound, min: 'staff' },
    { href: '/admin/pembayaran', label: 'Pembayaran', icon: CreditCard, min: 'staff' },
    { href: '/admin/notifikasi', label: 'Notifikasi', icon: Bell, min: 'staff' },
  ] },
  { title: 'Katalog', items: [
    { href: '/admin/brand', label: 'Brand', icon: Store, min: 'admin' },
    { href: '/admin/katalog', label: 'Produk', icon: Coffee, min: 'admin' },
    { href: '/admin/varian', label: 'Customisasi', icon: SlidersHorizontal, min: 'admin' },
    { href: '/admin/harga', label: 'Harga', icon: Tags, min: 'admin' },
    { href: '/admin/outlet', label: 'Outlet', icon: MapPin, min: 'admin' },
    { href: '/admin/promo', label: 'Promo', icon: Percent, min: 'admin' },
    { href: '/admin/biaya', label: 'Biaya', icon: PiggyBank, min: 'admin' },
  ] },
  { title: 'Internal brand', items: [
    { href: '/admin/brand-info', label: 'Brand Information', icon: BookOpen, min: 'admin', secret: true },
    { href: '/admin/pass', label: 'Pass Management', icon: KeyRound, min: 'admin', secret: true },
    { href: '/admin/wifi', label: 'Daily Wi-Fi Password', icon: Wifi, min: 'admin', secret: true },
  ] },
  { title: 'Laporan & sistem', items: [
    { href: '/admin/laporan', label: 'Laporan Keuangan', icon: Receipt, min: 'admin' },
    { href: '/admin/leaderboard', label: 'Leaderboard', icon: Trophy, min: 'staff' },
    { href: '/admin/pengaturan', label: 'Pengaturan', icon: Settings, min: 'admin' },
    { href: '/admin/admins', label: 'Admin', icon: Users, min: 'admin' },
  ] },
];

function useUnread() {
  const [n, setN] = useState(0);
  const toast = useToast();
  useEffect(() => {
    const sb = supabaseBrowser();
    const load = () => sb.from('notifications').select('id', { count: 'exact', head: true }).eq('audience', 'admin').is('read_at', null).then(({ count }) => setN(count ?? 0));
    load();
    const ch = sb.channel(channelName('admin-notif'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (p) => {
        const row = p.new as { audience: string; title: string };
        if (row.audience === 'admin') toast(row.title, 'info');
        load();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications' }, load)
      .subscribe();
    const iv = setInterval(load, 60_000);
    return () => { sb.removeChannel(ch); clearInterval(iv); };
  }, [toast]);
  return n;
}

export function AdminShell({ profile, children }: { profile: AdminProfile; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { try { setCollapsed(localStorage.getItem('minchii_admin_nav') === '0'); } catch { /* abaikan */ } }, []);
  const toggleDesk = () => setCollapsed((c) => { try { localStorage.setItem('minchii_admin_nav', c ? '1' : '0'); } catch { /* abaikan */ } return !c; });
  const unread = useUnread();
  const can = (r: AdminRole) => RANK[profile.role] >= RANK[r];
  const active = (h: string) => (h === '/admin' ? path === '/admin' : path.startsWith(h));

  const nav = (
    <nav className="space-y-4" aria-label="Menu admin">
      {GROUPS.map((g) => {
        const items = g.items.filter((n) => can(n.min) && (!n.secret || profile.can_view_secrets));
        if (!items.length) return null;
        return (
          <div key={g.title}>
            <p className="mb-1 px-3 text-[11px] font-black uppercase tracking-wider text-white/50">{g.title}</p>
            {items.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)}
                className={cn('flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-bold transition', active(href) ? 'border-2 border-cream bg-pink text-plum' : 'text-white/80 hover:bg-white/10')}>
                <Icon size={17} /> {label}
                {href === '/admin/notifikasi' && unread > 0 && <span className="ml-auto rounded-full bg-butter px-1.5 text-xs text-plum">{unread}</span>}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );

  return (
    <Ctx.Provider value={{ profile, can }}>
      <div className="flex min-h-screen">
        <aside className={cn('sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r-[2.5px] border-plum bg-night p-4', collapsed ? 'lg:hidden' : 'lg:flex')}>
          <Link href="/admin" className="mb-5 px-2"><span className="title-pop text-3xl" style={{ WebkitTextStroke: '2px rgb(var(--ink))' }}>MINCHII</span><span className="hand ml-1 text-lg text-white/70">admin</span></Link>
          {nav}
          <div className="mt-auto space-y-2 border-t border-white/15 pt-4 text-sm text-white/75">
            <p className="truncate px-2"><b className="text-white">{profile.display_name}</b> · {profile.role}{profile.can_view_secrets ? ' · data sensitif' : ''}</p>
            <Link href="/" target="_blank" className="flex items-center gap-2 px-2 hover:text-white"><ExternalLink size={14} /> Lihat website</Link>
            <LogoutButton className="flex w-full items-center gap-2 rounded-2xl px-2 py-2 font-bold text-white/80 hover:bg-white/10" />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b-[2.5px] border-plum bg-cream/90 px-4 py-2.5 backdrop-blur">
            <button aria-label="Buka atau tutup menu" aria-expanded={open || !collapsed} onClick={() => (window.matchMedia('(min-width: 1024px)').matches ? toggleDesk() : setOpen(true))} className="rounded-xl border-2 border-plum bg-cream p-2 shadow-pop hover:bg-pink-soft"><Menu /></button>
            <span className={cn('title-pop text-2xl', !collapsed && 'lg:invisible')} style={{ WebkitTextStroke: '2px rgb(var(--ink))' }}>MINCHII</span>
            <div className="flex items-center gap-2"><ThemeToggle />
            <Link href="/admin/notifikasi" aria-label={`${unread} notifikasi belum dibaca`} className="relative rounded-full border-2 border-plum bg-cream p-2 shadow-pop">
              <Bell size={18} />
              {unread > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-[20px] rounded-full border-2 border-plum bg-pink px-1 text-center text-[11px] font-black">{unread > 99 ? '99+' : unread}</span>}
            </Link></div>
          </header>
          <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-plum/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col overflow-y-auto bg-night p-4 animate-slideup">
            <div className="mb-4 flex items-center justify-between">
              <span className="title-pop text-2xl" style={{ WebkitTextStroke: '2px rgb(var(--ink))' }}>MINCHII</span>
              <button aria-label="Tutup menu" onClick={() => setOpen(false)} className="rounded-xl p-2 text-white hover:bg-white/10"><X /></button>
            </div>
            {nav}
            <div className="mt-6 border-t border-white/15 pt-4 text-sm text-white/75">
              <p className="mb-2 px-2">{profile.display_name} · {profile.role}</p>
              <LogoutButton className="flex w-full items-center gap-2 rounded-2xl px-2 py-2 font-bold text-white/80 hover:bg-white/10" />
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function PageHead({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="title-pop text-3xl sm:text-4xl">{title}</h1>
        {desc && <p className="hand mt-1 text-lg text-plum-soft">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function RequireRole({ min, secret, children }: { min: AdminRole; secret?: boolean; children: React.ReactNode }) {
  const { can, profile } = useAdmin();
  if (!can(min) || (secret && !profile.can_view_secrets)) {
    return <p className="sticker p-6 text-center font-bold text-plum-soft">Halaman ini hanya untuk role {min} ke atas{secret ? ' dengan izin data sensitif' : ''}.</p>;
  }
  return <>{children}</>;
}
