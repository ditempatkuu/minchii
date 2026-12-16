import type { Brand } from '@/lib/types';

/** Identitas brand: logo (jika diunggah admin) atau monogram berwarna. */
export function BrandMark({ brand, size = 48 }: { brand: Pick<Brand, 'name' | 'color' | 'logo_url'>; size?: number }) {
  const initials = brand.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  if (brand.logo_url) {
    return <img src={brand.logo_url} alt={`Logo ${brand.name}`} width={size} height={size} className="rounded-2xl border-2 border-plum bg-white object-contain p-1 shadow-pop" style={{ width: size, height: size }} />;
  }
  return (
    <div
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-plum font-display font-extrabold text-white shadow-pop"
      style={{ width: size, height: size, background: brand.color, fontSize: size * 0.36 }}
    >
      {initials}
    </div>
  );
}
