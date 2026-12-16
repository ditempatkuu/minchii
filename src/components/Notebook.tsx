import { Bunny } from './Mascot';
import { cn } from '@/lib/format';

/** Kartu "buku catatan" biru dengan ring spiral & kertas putih (gaya tema MINCHII). */
export function Notebook({ children, className = '', paperClass = '', bunny = false, rings = true, title }: {
  children: React.ReactNode; className?: string; paperClass?: string; bunny?: boolean; rings?: boolean; title?: React.ReactNode;
}) {
  return (
    <div className={cn('notebook', className)}>
      {rings && (
        <div aria-hidden className="absolute -top-4 left-6 flex gap-2">
          {[0, 1].map((i) => <span key={i} className="block h-8 w-5 rounded-full border-[3px] border-plum bg-transparent" style={{ clipPath: 'inset(0 0 45% 0)' }} />)}
        </div>
      )}
      {bunny && <div aria-hidden className="absolute -right-3 -top-12 animate-float sm:-right-5"><Bunny size={92} peek /></div>}
      <div className={cn('notebook-paper p-4 sm:p-6', paperClass)}>
        {title && <div className="mb-4">{title}</div>}
        {children}
      </div>
    </div>
  );
}

/** Daftar bernomor dengan lingkaran & garis penghubung (seperti tema). */
export function NumberedList({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ol className="relative space-y-5">
      <span aria-hidden className="absolute bottom-6 left-[22px] top-6 w-[2.5px] bg-plum" />
      {items.map((s, i) => (
        <li key={s.title} className="relative flex gap-4">
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[2.5px] border-plum bg-cream font-display text-lg font-extrabold">{i + 1}</span>
          <div className="pt-1">
            <p className="font-extrabold">{s.title}</p>
            <p className="hand text-lg leading-snug text-plum-soft">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PopTitle({ children, as: Tag = 'h2', className = '', tone = '' }: { children: React.ReactNode; as?: 'h1' | 'h2' | 'h3'; className?: string; tone?: '' | 'white' | 'pink' }) {
  return <Tag className={cn('title-pop leading-[1.05]', tone && `title-pop-${tone}`, className)}>{children}</Tag>;
}
