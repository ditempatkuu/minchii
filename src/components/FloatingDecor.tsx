import { Bunny } from './Mascot';

const Heart = ({ c = '#F7B8CE' }: { c?: string }) => (
  <svg viewBox="0 0 24 22" width="100%" height="100%"><path d="M12 20 C 2 13, 1 6, 5.5 3 C 8.5 1, 11 3, 12 5 C 13 3, 15.5 1, 18.5 3 C 23 6, 22 13, 12 20 Z" fill={c} stroke="#5A3A35" strokeWidth="1.8" strokeLinejoin="round" /></svg>
);
const Spark = ({ c = '#FFF0AE' }: { c?: string }) => (
  <svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" fill={c} stroke="#5A3A35" strokeWidth="1.6" strokeLinejoin="round" /></svg>
);
const Cloud = () => (
  <svg viewBox="0 0 64 36" width="100%" height="100%"><path d="M14 32 C 4 32, 2 20, 12 18 C 12 8, 26 4, 32 12 C 38 2, 56 6, 52 18 C 62 20, 60 32, 50 32 Z" fill="#fff" stroke="#5A3A35" strokeWidth="2.2" strokeLinejoin="round" /></svg>
);
const Cup = () => (
  <svg viewBox="0 0 40 52" width="100%" height="100%"><path d="M24 2 L21 14" stroke="#F49AB8" strokeWidth="3.5" strokeLinecap="round" /><rect x="6" y="12" width="28" height="6" rx="3" fill="#BFE3F7" stroke="#5A3A35" strokeWidth="2" /><path d="M8 18 H32 L29 48 Q28.5 50 26 50 H14 Q11.5 50 11 48 Z" fill="#FFDCE7" stroke="#5A3A35" strokeWidth="2" /><circle cx="16" cy="33" r="1.6" fill="#5A3A35" /><circle cx="24" cy="33" r="1.6" fill="#5A3A35" /><path d="M18 37 q2 2 4 0" stroke="#5A3A35" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
);

// posisi tetap agar render server & klien identik
const ITEMS: { el: React.ReactNode; top: string; left: string; size: number; anim: string; delay: string; hideSm?: boolean }[] = [
  { el: <Heart />, top: '12%', left: '4%', size: 26, anim: 'animate-drift', delay: '0s' },
  { el: <Spark />, top: '22%', left: '92%', size: 22, anim: 'animate-twinkle', delay: '-1s' },
  { el: <Cloud />, top: '8%', left: '70%', size: 70, anim: 'animate-drift', delay: '-3s', hideSm: true },
  { el: <Bunny size={60} />, top: '58%', left: '93%', size: 56, anim: 'animate-float', delay: '-2s', hideSm: true },
  { el: <Heart c="#BFE3F7" />, top: '70%', left: '2%', size: 22, anim: 'animate-drift', delay: '-5s' },
  { el: <Cup />, top: '40%', left: '1.5%', size: 34, anim: 'animate-bob', delay: '-1.5s', hideSm: true },
  { el: <Spark c="#F7B8CE" />, top: '86%', left: '88%', size: 18, anim: 'animate-twinkle', delay: '-2.2s' },
  { el: <Heart />, top: '46%', left: '96%', size: 18, anim: 'animate-drift', delay: '-7s' },
  { el: <Cloud />, top: '78%', left: '40%', size: 60, anim: 'animate-drift', delay: '-6s', hideSm: true },
  { el: <Spark />, top: '4%', left: '30%', size: 16, anim: 'animate-twinkle', delay: '-.6s' },
];

/** Hiasan melayang di belakang konten — tampil di halaman pelanggan & dashboard admin. */
export function FloatingDecor() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden">
      {ITEMS.map((it, i) => (
        <div key={i} className={`absolute opacity-80 ${it.anim} ${it.hideSm ? 'hidden md:block' : ''}`}
          style={{ top: it.top, left: it.left, width: it.size, height: it.size, animationDelay: it.delay }}>
          {it.el}
        </div>
      ))}
    </div>
  );
}
