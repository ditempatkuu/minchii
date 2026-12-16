import type { Metadata } from 'next';
import { ShieldCheck, ScrollText } from 'lucide-react';
import { getStore } from '@/lib/data';
import { FaqList } from '@/components/FaqList';
import { SectionTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'FAQ & Syarat Ketentuan' };

export default async function FaqPage() {
  const { settings } = await getStore();
  const terms = (settings?.terms ?? '').split('\n').map((t) => t.trim()).filter(Boolean);
  return (
    <div className="mx-auto max-w-3xl space-y-12 px-4 py-8">
      <section>
        <SectionTitle kicker="Bantuan" title="Pertanyaan yang sering ditanyakan" />
        <FaqList items={settings?.faq ?? []} />
      </section>
      <section id="syarat" className="scroll-mt-24">
        <SectionTitle kicker="Penting" title="Syarat & Ketentuan" />
        <ol className="space-y-2">
          {terms.map((t, i) => (
            <li key={i} className="sticker flex gap-3 p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-soft text-sm font-black text-pink-ink">{i + 1}</span>
              <span className="text-plum">{t}</span>
            </li>
          ))}
        </ol>
        {terms.length === 0 && <p className="flex items-center gap-2 text-plum-soft"><ScrollText size={18} /> Belum diatur.</p>}
      </section>
      {settings?.warranty_info && (
        <section id="garansi" className="scroll-mt-24">
          <SectionTitle kicker="Tenang aja" title="Garansi pesanan" />
          <p className="sticker flex gap-3 whitespace-pre-line bg-lav-soft p-5"><ShieldCheck className="shrink-0" /> {settings.warranty_info}</p>
        </section>
      )}
    </div>
  );
}
