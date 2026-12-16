/**
 * "Mimi" — kelinci maskot ORIGINAL MINCHII (desain sendiri, bukan karakter berhak cipta).
 * Bisa diganti aset berlisensi lewat Pengaturan → Gambar maskot.
 */
export function Bunny({ size = 120, className = '', peek = false, sleep = false }: { size?: number; className?: string; peek?: boolean; sleep?: boolean }) {
  return (
    <svg viewBox="0 0 160 150" width={size} height={(size * 150) / 160} className={className} role="img" aria-label="Mimi, kelinci maskot MINCHII">
      {/* telinga */}
      <g stroke="#5A3A35" strokeWidth="3.5" strokeLinejoin="round">
        <path d="M52 62 C 34 36, 30 10, 44 6 C 58 2, 66 30, 68 56 Z" fill="#FBC9DA" />
        <path d="M92 56 C 96 28, 108 4, 122 10 C 136 16, 124 42, 106 64 Z" fill="#FBC9DA" />
      </g>
      <path d="M50 50 C 42 34, 42 18, 47 15 C 53 13, 58 30, 60 48 Z" fill="#F49AB8" />
      <path d="M100 50 C 104 34, 112 18, 118 20 C 123 24, 116 38, 106 54 Z" fill="#F49AB8" />
      {/* pita */}
      <g stroke="#5A3A35" strokeWidth="3" strokeLinejoin="round">
        <path d="M96 52 l-14 -10 l-2 16 Z" fill="#9FD6F2" />
        <path d="M96 52 l14 -12 l2 17 Z" fill="#9FD6F2" />
        <circle cx="96" cy="52" r="5" fill="#BFE3F7" />
      </g>
      {/* kepala/badan */}
      <ellipse cx="80" cy={peek ? 100 : 96} rx="60" ry={peek ? 46 : 50} fill="#FFDCE7" stroke="#5A3A35" strokeWidth="3.5" />
      {/* mata */}
      {sleep ? (
        <g stroke="#5A3A35" strokeWidth="3.5" fill="none" strokeLinecap="round">
          <path d="M52 94 q8 8 16 0" /><path d="M92 94 q8 8 16 0" />
        </g>
      ) : (
        <>
          <ellipse cx="60" cy="94" rx="6" ry="7.5" fill="#5A3A35" />
          <ellipse cx="100" cy="94" rx="6" ry="7.5" fill="#5A3A35" />
          <circle cx="62" cy="91" r="2.2" fill="#fff" />
          <circle cx="102" cy="91" r="2.2" fill="#fff" />
        </>
      )}
      {sleep && (
        <g fill="#7CC4EA" stroke="#5A3A35" strokeWidth="1.5" fontFamily="Sniglet, sans-serif" fontWeight="800">
          <text x="118" y="40" fontSize="18">z</text><text x="130" y="26" fontSize="14">z</text><text x="140" y="14" fontSize="11">z</text>
        </g>
      )}
      {/* pipi & mulut */}
      <ellipse cx="46" cy="108" rx="10" ry="6" fill="#F49AB8" opacity=".75" />
      <ellipse cx="114" cy="108" rx="10" ry="6" fill="#F49AB8" opacity=".75" />
      <path d="M74 104 q6 7 12 0" stroke="#5A3A35" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M78 101 h4" stroke="#5A3A35" strokeWidth="3" strokeLinecap="round" />
      {/* tangan menggenggam tepi (mode mengintip) */}
      {peek && (
        <g stroke="#5A3A35" strokeWidth="3">
          <ellipse cx="44" cy="140" rx="14" ry="9" fill="#FFDCE7" />
          <ellipse cx="116" cy="140" rx="14" ry="9" fill="#FFDCE7" />
        </g>
      )}
    </svg>
  );
}

export function Mascot({ size = 160, className = '', imageUrl, sleep = false }: { size?: number; className?: string; imageUrl?: string | null; sleep?: boolean }) {
  if (imageUrl && !sleep) return <img src={imageUrl} alt="Maskot MINCHII" width={size} height={size} className={className} style={{ objectFit: 'contain' }} />;
  return <Bunny size={size} className={className} sleep={sleep} />;
}
