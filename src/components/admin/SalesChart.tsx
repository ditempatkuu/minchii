'use client';
import { useState } from 'react';
import { rupiah } from '@/lib/format';

/** Grafik batang ringan (SVG murni, tanpa library). */
export function SalesChart({ data }: { data: { date: string; revenue: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const W = 640, H = 220, P = 28, bw = (W - P * 2) / Math.max(1, data.length);
  const sel = hover !== null ? data[hover] : data[data.length - 1];
  return (
    <div>
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-xl font-black">{rupiah(sel?.revenue ?? 0)}</span>
        <span className="text-sm text-plum-soft">{sel ? `${new Date(sel.date).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })} · ${sel.orders} pesanan` : ''}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Grafik penjualan harian">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={P} x2={W - P} y1={H - P - (H - P * 2) * f} y2={H - P - (H - P * 2) * f} stroke="#EEE7FD" strokeDasharray="4 4" />
        ))}
        {data.map((d, i) => {
          const h = ((H - P * 2) * d.revenue) / max;
          const x = P + i * bw + bw * 0.15;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onTouchStart={() => setHover(i)}>
              <rect x={P + i * bw} y={P} width={bw} height={H - P * 2} fill="transparent" />
              <rect x={x} y={H - P - Math.max(h, 2)} width={bw * 0.7} height={Math.max(h, 2)} rx={6}
                fill={hover === i || (hover === null && i === data.length - 1) ? '#E58DB0' : '#CBB9F2'} />
              {(i % 2 === data.length % 2 || data.length <= 8) && (
                <text x={x + bw * 0.35} y={H - 8} textAnchor="middle" fontSize="11" fill="#7A6680" fontWeight="700">
                  {new Date(d.date).getDate()}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
