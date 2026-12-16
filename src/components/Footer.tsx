import Link from 'next/link';
import { AtSign, MessageCircle, Radio } from 'lucide-react';
import type { StoreSettings } from '@/lib/types';
import { Logo } from './Shell';

export function Footer({ settings }: { settings: StoreSettings | null }) {
  const wa = settings?.whatsapp ?? '6285808441572';
  const ig = settings?.instagram ?? 'wwdiaaarc';
  return (
    <footer className="mt-16 border-t-[2.5px] border-plum bg-lav pb-28 pt-10 md:pb-10">
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-2 px-4 text-center">
        <Logo />
        <p className="hand text-xl">{settings?.tagline}</p>
        <p className="max-w-xl text-xs text-plum-soft">
          MINCHII adalah penyedia jasa order independen, <b>bukan</b> website resmi dari brand manapun.
        </p>
        <p className="mt-2 text-[11px] font-black uppercase tracking-wider text-plum-soft">Hubungi & sosial media</p>
        <ul className="space-y-1.5 text-sm">
          <li><a className="inline-flex items-center gap-2 hover:text-pink-ink" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Chat WhatsApp</a></li>
          {settings?.whatsapp_channel_url && <li><a className="inline-flex items-center gap-2 hover:text-pink-ink" href={settings.whatsapp_channel_url} target="_blank" rel="noopener noreferrer"><Radio size={16} /> Saluran WhatsApp</a></li>}
          <li><a className="inline-flex items-center gap-2 hover:text-pink-ink" href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer"><AtSign size={16} /> Instagram @{ig}</a></li>
        </ul>
        <p className="mt-1 text-xs font-bold"><Link className="hover:text-pink-ink" href="/faq#syarat">Syarat & Ketentuan</Link> · <Link className="hover:text-pink-ink" href="/faq">FAQ</Link></p>
      </div>
      <p className="mt-6 text-center text-xs text-plum-soft">
        Copyright © {new Date().getFullYear()} webchA! ·{' '}
        <a href="https://x.com/ditempatkuu" target="_blank" rel="noopener noreferrer" className="font-bold text-plum underline decoration-pink-deep decoration-2 underline-offset-2 hover:text-pink-ink">@ditempatkuu</a>
      </p>
    </footer>
  );
}
