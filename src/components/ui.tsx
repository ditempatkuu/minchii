'use client';
import { useEffect, useRef } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { cn } from '@/lib/format';
import { Mascot } from './Mascot';

export const btn = {
  primary: 'inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-plum bg-pink px-5 py-3 font-extrabold text-plum shadow-pop transition hover:-translate-y-px active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50',
  dark: 'inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-plum bg-lav px-5 py-3 font-extrabold text-plum shadow-pop transition hover:bg-lav-deep active:translate-y-px disabled:opacity-50',
  soft: 'inline-flex items-center justify-center gap-2 rounded-full border-2 border-plum bg-cream px-4 py-2.5 font-bold text-plum transition hover:bg-lav-soft active:translate-y-px disabled:opacity-50',
  ghost: 'inline-flex items-center justify-center gap-2 rounded-full px-3 py-2 font-bold text-plum transition hover:bg-pink-soft disabled:opacity-50',
  danger: 'inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-plum bg-red-400 px-5 py-3 font-extrabold text-white shadow-pop transition hover:bg-red-500 disabled:opacity-50',
  wa: 'inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-plum bg-[#25D366] px-5 py-3 font-extrabold text-white shadow-pop transition hover:brightness-105 active:translate-y-px',
};

export const input = 'w-full rounded-2xl border-2 border-plum/40 bg-white px-4 py-3 text-plum outline-none transition placeholder:text-plum-faint focus:border-lav-deep focus:ring-4 focus:ring-lav/30';
export const card = 'rounded-3xl border-[2.5px] border-plum bg-cream shadow-ink';

export function Badge({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold', className)}>{children}</span>;
}

export function SampleBadge() {
  return <Badge className="bg-butter text-plum" >Harga contoh</Badge>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cn('animate-shimmer rounded-2xl bg-[linear-gradient(90deg,#F4EEFB_0%,#FCE3ED_50%,#F4EEFB_100%)] bg-[length:800px_100%]', className)} />;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <Mascot size={120} className="animate-bob" />
      <h3 className="mt-4 text-xl font-black text-plum">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-plum-soft">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function QtyStepper({ value, onChange, min = 1, max = 20, size = 'md' }: { value: number; onChange: (n: number) => void; min?: number; max?: number; size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <div className="inline-flex items-center gap-1 rounded-full border-2 border-plum bg-lav-soft p-1">
      <button type="button" aria-label="Kurangi" className={cn(s, 'flex items-center justify-center rounded-full border-2 border-plum bg-cream text-plum disabled:opacity-40')} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={16} /></button>
      <span className="w-8 text-center font-black text-plum" aria-live="polite">{value}</span>
      <button type="button" aria-label="Tambah" className={cn(s, 'flex items-center justify-center rounded-full border-2 border-plum bg-pink text-plum disabled:opacity-40')} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={16} /></button>
    </div>
  );
}

/** Modal / bottom-sheet aksesibel (Esc untuk tutup, fokus awal ke panel). */
export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-plum/40 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={cn('relative max-h-[92vh] w-full overflow-y-auto rounded-t-4xl border-[2.5px] border-plum bg-cream p-5 shadow-ink outline-none animate-slideup sm:rounded-4xl sm:animate-popin', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="mb-3 flex items-start justify-between gap-3">
          {title ? <h2 className="text-lg font-black text-plum">{title}</h2> : <span />}
          <button onClick={onClose} aria-label="Tutup" className="rounded-full bg-lav-soft p-2 text-plum hover:bg-lav/60"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel = 'Ya, lanjut', danger, onConfirm, onClose, children, busy }: {
  open: boolean; title: string; text?: string; confirmLabel?: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onClose: () => void; children?: React.ReactNode;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {text && <p className="text-plum-soft">{text}</p>}
      {children}
      <div className="mt-5 flex justify-end gap-2">
        <button className={btn.soft} onClick={onClose} disabled={busy}>Batal</button>
        <button className={danger ? btn.danger : btn.primary} onClick={onConfirm} disabled={busy}>{busy ? 'Memproses…' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function SectionTitle({ kicker, title, action }: { kicker?: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        {kicker && <p className="text-sm font-extrabold uppercase tracking-wider text-pink-ink">{kicker}</p>}
        <h2 className="title-pop text-3xl sm:text-4xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}
