import { ChevronDown } from 'lucide-react';
import type { FaqItem } from '@/lib/types';

export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="space-y-2">
      {items.map((f, i) => (
        <details key={i} className="group sticker p-4 open:bg-lav-soft">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-extrabold text-plum">
            {f.q}
            <ChevronDown size={18} className="shrink-0 transition group-open:rotate-180" />
          </summary>
          <p className="hand mt-2 whitespace-pre-line text-lg leading-snug text-plum-soft">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
