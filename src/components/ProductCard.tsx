import Link from 'next/link';
import { Plus } from 'lucide-react';
import { rupiah, strikePrice } from '@/lib/format';
import { ProductImage } from './DrinkArt';

export function ProductCard({ href, name, price, referencePrice, image_url, art_color, is_sample, brandName, description, popular, available = true, priceLabel }: {
  href: string; name: string; price: number; referencePrice?: number | null; image_url: string | null; art_color: string; is_sample: boolean;
  brandName?: string; description?: string | null; popular?: boolean; available?: boolean; priceLabel?: string;
}) {
  const before = strikePrice(price, referencePrice);
  const body = (
    <>
      <div className="relative aspect-square shrink-0 overflow-hidden border-b-[2.5px] border-plum">
        <ProductImage src={image_url} color={art_color} alt={name} className={available ? 'transition duration-300 group-hover:scale-105' : 'grayscale'} />
        {popular && <span className="absolute left-2 top-2 rounded-full border-2 border-plum bg-pink px-2 py-0.5 text-[11px] font-black">★ Populer</span>}
        {before && !is_sample && <span className="absolute right-2 top-2 rounded-full border-2 border-plum bg-butter px-2 py-0.5 text-[10px] font-black">Promo</span>}
        {is_sample && <span className="absolute right-2 top-2 rounded-full border-2 border-plum bg-butter px-2 py-0.5 text-[10px] font-black">contoh</span>}
        {!available && <span className="absolute inset-x-2 bottom-2 rounded-full border-2 border-plum bg-cream py-0.5 text-center text-xs font-black">Habis di outlet ini</span>}
      </div>
      <div className="flex flex-1 flex-col p-3">
        {brandName && <p className="text-[11px] font-extrabold uppercase tracking-wider text-plum-soft">{brandName}</p>}
        <p className="line-clamp-2 min-h-[2.5em] font-extrabold leading-tight">{name}</p>
        {description && <p className="mt-0.5 line-clamp-1 text-xs text-plum-soft">{description}</p>}
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="flex flex-wrap items-baseline gap-x-1.5 leading-tight">
            {before && <s className="text-xs font-bold text-plum-soft" aria-label={`Harga asli ${rupiah(before)}`}>{rupiah(before)}</s>}
            <span className="font-black text-pink-ink">{priceLabel && <span className="mr-1 text-[11px] font-bold text-plum-soft">{priceLabel}</span>}{rupiah(price)}</span>
          </span>
          {available && <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-plum bg-pink shadow-pop transition group-hover:scale-110"><Plus size={18} /></span>}
        </div>
      </div>
    </>
  );
  const cls = 'sticker group flex h-full w-full flex-col overflow-hidden transition hover:-translate-y-1';
  return available ? <Link href={href} className={cls}>{body}</Link> : <div className={`${cls} opacity-70`} aria-disabled>{body}</div>;
}
