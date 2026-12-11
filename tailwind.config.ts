import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // MINCHII — tema gingham pink + biru langit + garis cokelat. Nilai di globals.css (:root & .dark) agar mode gelap bisa bekerja.
        pink: { DEFAULT: 'rgb(var(--c-pink) / <alpha-value>)', soft: 'rgb(var(--c-pink-soft) / <alpha-value>)', deep: 'rgb(var(--c-pink-deep) / <alpha-value>)', ink: 'rgb(var(--c-pink-ink) / <alpha-value>)' },
        lav: { DEFAULT: 'rgb(var(--c-lav) / <alpha-value>)', soft: 'rgb(var(--c-lav-soft) / <alpha-value>)', deep: 'rgb(var(--c-lav-deep) / <alpha-value>)' },
        cream: 'rgb(var(--c-cream) / <alpha-value>)',
        butter: { DEFAULT: 'rgb(var(--c-butter) / <alpha-value>)', deep: 'rgb(var(--c-butter-deep) / <alpha-value>)' },
        night: { DEFAULT: 'rgb(var(--c-night) / <alpha-value>)', 2: 'rgb(var(--c-night-2) / <alpha-value>)', 3: 'rgb(var(--c-night-3) / <alpha-value>)' },
        plum: { DEFAULT: 'rgb(var(--c-plum) / <alpha-value>)', soft: 'rgb(var(--c-plum-soft) / <alpha-value>)', faint: 'rgb(var(--c-plum-faint) / <alpha-value>)' },
      },
      fontFamily: { sans: ['Nunito', 'ui-rounded', 'system-ui', 'sans-serif'], display: ['Sniglet', 'Nunito', 'ui-rounded', 'sans-serif'], hand: ['"Patrick Hand"', 'Nunito', 'cursive'] },
      borderRadius: { '4xl': '2rem' },
      boxShadow: {
        soft: '0 10px 30px -14px rgb(var(--ink) / 0.35)',
        ink: '4px 4px 0 0 rgb(var(--ink))',
        pop: '0 3px 0 0 rgb(var(--ink))',
        glow: '0 0 40px rgba(247, 184, 208, 0.6)',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        bob: { '0%,100%': { transform: 'translateY(0) rotate(-3deg)' }, '50%': { transform: 'translateY(-8px) rotate(3deg)' } },
        rise: { '0%': { transform: 'translateY(0)', opacity: '0' }, '10%': { opacity: '0.7' }, '100%': { transform: 'translateY(-420px)', opacity: '0' } },
        drift: { '0%': { transform: 'translate(0,0) rotate(-6deg)' }, '50%': { transform: 'translate(14px,-22px) rotate(6deg)' }, '100%': { transform: 'translate(0,0) rotate(-6deg)' } },
        twinkle: { '0%,100%': { opacity: '.35', transform: 'scale(.85)' }, '50%': { opacity: '1', transform: 'scale(1.1)' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        popin: { '0%': { transform: 'scale(.92)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        slideup: { '0%': { transform: 'translateY(16px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        bob: 'bob 4s ease-in-out infinite',
        rise: 'rise linear infinite',
        drift: 'drift 9s ease-in-out infinite',
        twinkle: 'twinkle 3s ease-in-out infinite',
        shimmer: 'shimmer 1.4s linear infinite',
        popin: 'popin .18s ease-out',
        slideup: 'slideup .22s ease-out',
      },
    },
  },
  plugins: [],
};
export default config;
