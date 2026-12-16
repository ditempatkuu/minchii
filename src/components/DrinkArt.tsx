/** Ilustrasi minuman kawaii (placeholder foto produk). Warna isi mengikuti art_color produk. */
export function DrinkArt({ color = '#C8A27A', size = 120, face = true, className = '' }: { color?: string; size?: number; face?: boolean; className?: string }) {
  const id = 'g' + color.replace('#', '');
  return (
    <svg viewBox="0 0 120 140" width={size} height={(size * 140) / 120} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity=".55" />
          <stop offset="35%" stopColor={color} />
          <stop offset="100%" stopColor={color} />
        </linearGradient>
      </defs>
      <path d="M70 6 L 64 40" stroke="#F7B8D0" strokeWidth="7" strokeLinecap="round" />
      <path d="M26 34 Q 60 6 94 34 Z" fill="#FFFFFF" stroke="#CBB9F2" strokeWidth="3" />
      <rect x="20" y="32" width="80" height="10" rx="5" fill="#FFFFFF" stroke="#CBB9F2" strokeWidth="3" />
      <path d="M26 44 L 94 44 L 86 128 Q 85 134 79 134 L 41 134 Q 35 134 34 128 Z" fill="#FFFFFF" fillOpacity=".7" stroke="#CBB9F2" strokeWidth="3" />
      <path d="M30 60 L 90 60 L 85.5 127 Q 85 131 80 131 L 40 131 Q 35 131 34.5 127 Z" fill={`url(#${id})`} />
      <rect x="40" y="66" width="14" height="12" rx="3" fill="#fff" opacity=".55" transform="rotate(-12 47 72)" />
      <rect x="64" y="72" width="13" height="11" rx="3" fill="#fff" opacity=".45" transform="rotate(14 70 77)" />
      {face && (
        <g>
          <circle cx="50" cy="100" r="3.4" fill="#49354F" />
          <circle cx="70" cy="100" r="3.4" fill="#49354F" />
          <path d="M55 106 Q 60 111 65 106" stroke="#49354F" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <ellipse cx="43" cy="107" rx="5" ry="3" fill="#F7B8D0" opacity=".9" />
          <ellipse cx="77" cy="107" rx="5" ry="3" fill="#F7B8D0" opacity=".9" />
        </g>
      )}
    </svg>
  );
}

export function ProductImage({ src, color, alt, className = '' }: { src: string | null; color: string; alt: string; className?: string }) {
  if (src) return <img src={src} alt={alt} className={`h-full w-full object-cover ${className}`} loading="lazy" />;
  return (
    <div className={`flex h-full w-full items-center justify-center bg-gradient-to-b from-cream to-lav-soft ${className}`}>
      <DrinkArt color={color} size={84} />
    </div>
  );
}
