'use client';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/format';

const KEY = 'minchii_theme';

/** Tombol ikon mode gelap/terang. Pilihan disimpan di perangkat (localStorage) dan hanya mengikuti OS bila belum pernah dipilih. */
export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);
  const toggle = () => {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem(KEY, next ? 'dark' : 'light'); } catch { /* abaikan */ }
    setDark(next);
  };
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'} aria-pressed={dark} title={dark ? 'Mode terang' : 'Mode gelap'}
      className={cn('flex h-9 w-9 items-center sm:h-10 sm:w-10 justify-center rounded-full border-2 border-plum bg-cream shadow-pop transition hover:bg-pink-soft', className)}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/** Dijalankan sebelum render agar tidak berkedip. */
export const THEME_INIT = `try{var t=localStorage.getItem('${KEY}');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;
