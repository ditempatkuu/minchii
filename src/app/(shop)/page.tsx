import Link from 'next/link';
import { Bike, MapPin, MessageCircle, Search, Store, Ticket } from 'lucide-react';
import { getBrands, getCategories, getPopular, getPromos, getStore } from '@/lib/data';
import { rupiah } from '@/lib/format';
import { BrandMark } from '@/components/BrandMark';
import { ProductCard } from '@/components/ProductCard';
import { FaqList } from '@/components/FaqList';
import { Notebook, NumberedList, PopTitle } from '@/components/Notebook';
import { StorePill } from '@/components/Shell';
import { DrinkArt } from '@/components/DrinkArt';

export default async function HomePage() {
  const [{ settings, status }, brands, popular, promos, cats] = await Promise.all([getStore(), getBrands(), getPopular(8), getPromos(), getCategories()]);
  const open = !!status?.is_open;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 pb-6 pt-6">
      {/* Langsung ke brand & menu */}
      <section className="flex flex-col items-center gap-3 text-center md:flex-row md:justify-between md:text-left">
        <div>
          <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
            <StorePill status={status} />
            <span className="chip-ink px-3 py-1 text-xs">Jasa order multi-brand</span>
          </div>
          <p className="hand mt-2 text-2xl text-plum sm:text-3xl">{settings?.tagline}</p>
          {!open && status?.message && <p className="mt-2 rounded-2xl border-2 border-plum bg-red-50 px-4 py-2 text-sm font-bold text-red-700">{status.message}</p>}
        </div>
        <form action="/cari" className="flex w-full max-w-md gap-2" role="search">
          <label className="relative flex-1">
            <span className="sr-only">Cari brand atau menu</span>
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-plum-soft" />
            <input name="q" minLength={2} required placeholder="Cari brand atau menu… (mis. matcha)" className="w-full rounded-full border-[2.5px] border-plum bg-cream py-3 pl-11 pr-4 text-base outline-none focus:ring-4 focus:ring-lav" />
          </label>
          <button className="rounded-full border-[2.5px] border-plum bg-lav px-5 font-extrabold shadow-pop">Cari</button>
        </form>
      </section>

      {/* Brand */}
      <section id="brand">
        <div className="mb-4 flex items-end justify-between"><PopTitle className="text-3xl sm:text-4xl">Pilih brand</PopTitle>
          <div className="flex gap-2"><Link href="/outlet-terdekat" className="inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-plum bg-lav px-4 py-2 text-sm font-extrabold shadow-pop"><MapPin size={16} /> Outlet terdekat</Link><Link href="/brand" className="chip-ink hidden px-4 py-2 text-sm sm:inline-flex">Semua brand →</Link></div></div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {brands.map((b) => (
            <Link key={b.id} href={`/brand/${b.slug}`} className="sticker group flex flex-col items-center p-4 text-center transition hover:-translate-y-1">
              <BrandMark brand={b} size={60} />
              <p className="mt-3 font-display text-lg font-extrabold leading-tight">{b.name}</p>
              <p className="hand text-base text-plum-soft">{b.tagline}</p>
              <span className={`mt-2 rounded-full border-2 border-plum px-2 py-0.5 text-[11px] font-extrabold ${b.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{b.is_available ? 'Pilih outlet' : 'Sementara tutup'}</span>
            </Link>
          ))}
          {brands.length === 0 && <p className="col-span-full sticker p-6 text-center">Belum ada brand aktif.</p>}
        </div>
      </section>

      {/* Kategori */}
      {cats.length > 0 && (
        <section>
          <PopTitle className="mb-4 text-3xl">Kategori minuman</PopTitle>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <Link key={c.name} href={`/cari?q=${encodeURIComponent(c.name)}`} className="chip-ink inline-flex items-center gap-2 px-4 py-2 hover:bg-pink-soft">
                <span className="h-6 w-5"><DrinkArt size={20} /></span>{c.name}<span className="text-xs text-plum-soft">{c.products}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Populer */}
      {popular.length > 0 && (
        <section>
          <PopTitle className="mb-4 text-3xl">Produk populer</PopTitle>
          <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
            {popular.map((p) => (
              <div key={p.id} className="w-40 shrink-0 snap-start sm:w-auto">
                <ProductCard href={`/brand/${p.brand_slug}?produk=${p.id}`} name={p.name} price={p.price} referencePrice={p.reference_price} image_url={p.image_url} art_color={p.art_color} is_sample={p.is_sample} brandName={p.brand_name} popular priceLabel="mulai" />
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-plum-soft">Harga bisa berbeda per outlet. Pilih outlet untuk melihat harga pastinya.</p>
        </section>
      )}

      {/* Promo */}
      {promos.length > 0 && (
        <section>
          <PopTitle className="mb-4 text-3xl">Promo</PopTitle>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {promos.map((p) => (
              <div key={p.id} className="sticker bg-pink-soft p-5">
                <p className="font-display text-xl font-extrabold">{p.title}</p>
                {p.description && <p className="hand mt-1 text-lg text-plum-soft">{p.description}</p>}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                  {p.code ? <span className="rounded-full border-2 border-dashed border-plum bg-cream px-3 py-1 font-black tracking-widest">{p.code}</span> : <span className="chip-ink px-3 py-1">Otomatis</span>}
                  {p.min_purchase > 0 && <span className="chip-ink px-2 py-1">Min. {rupiah(p.min_purchase)}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Layanan */}
      <section>
        <PopTitle className="mb-4 text-3xl">Informasi layanan</PopTitle>
        <div className="grid gap-4 md:grid-cols-4">
          {[
            { icon: Store, t: 'Pickup', d: 'Ambil sendiri di outlet pilihan, bisa dijadwalkan.', bg: 'bg-lav-soft' },
            { icon: Bike, t: 'Delivery', d: 'Dikirim ke alamatmu sesuai jangkauan & ongkir outlet.', bg: 'bg-pink-soft' },
            { icon: MessageCircle, t: 'Bayar via WhatsApp', d: 'Detail pesanan terkirim otomatis, admin konfirmasi & beri instruksi bayar.', bg: 'bg-butter' },
            { icon: Ticket, t: 'Pantau pesanan', d: 'Nomor antrean & progres muncul setelah pembayaran dikonfirmasi admin.', bg: 'bg-cream' },
          ].map((x) => (
            <div key={x.t} className={`sticker p-5 ${x.bg}`}>
              <x.icon />
              <p className="mt-2 font-display text-lg font-extrabold">{x.t}</p>
              <p className="hand text-lg leading-snug text-plum-soft">{x.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cara order */}
      <section>
        <Notebook bunny paperClass="p-5">
          <PopTitle as="h2" className="text-3xl">Order minuman,<br /><span className="title-pop-pink">tanpa ribet</span></PopTitle>
          <div className="mt-5">
            <NumberedList items={[
              { title: 'Pilih brand & outlet', text: 'Cari outlet di kota mana saja, misal pesan dari Depok walau kamu di Bogor.' },
              { title: 'Customisasi menu', text: 'Ukuran, gula, es, susu, topping, extra shot — sesukamu.' },
              { title: 'Delivery atau pickup', text: 'Bayar via WhatsApp, admin konfirmasi, lalu pantau nomor antreanmu.' },
            ]} />
          </div>
        </Notebook>
      </section>

      {/* FAQ */}
      <section>
        <div className="mb-4 flex items-end justify-between"><PopTitle className="text-3xl">FAQ</PopTitle>
          <Link href="/faq" className="chip-ink px-4 py-2 text-sm">Lengkap →</Link></div>
        <FaqList items={(settings?.faq ?? []).slice(0, 4)} />
      </section>
    </div>
  );
}
