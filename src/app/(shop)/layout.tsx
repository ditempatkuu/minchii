import { CartProvider } from '@/lib/cart';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import { getBrands, getStore } from '@/lib/data';
import { Header, BottomNav, FloatingCart } from '@/components/Shell';
import { Footer } from '@/components/Footer';
import { RealtimeRefresh } from '@/components/RealtimeRefresh';
import { WelcomeDialog } from '@/components/WelcomeDialog';
import { StoreStatusDialog } from '@/components/StoreStatusDialog';
import { SetupNotice } from '@/components/SetupNotice';

// Halaman publik disimpan siap-saji maks. 30 detik (lihat PUBLIC_REVALIDATE). Halaman yang memakai login/cookie tetap dinamis otomatis.
export const revalidate = 30;

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabaseEnv) return <SetupNotice />;
  const [{ settings, status }, brands] = await Promise.all([getStore(), getBrands()]);
  return (
    <CartProvider>
      <Header status={status} instagram={settings?.instagram} brands={brands} settings={settings} />
      {settings?.announcement && (
        <div className="border-b-2 border-plum bg-butter px-4 py-2 text-center text-sm font-bold text-plum">{settings.announcement}</div>
      )}
      <main className="min-h-[60vh] pb-24 md:pb-0">{children}</main>
      <Footer settings={settings} />
      <WelcomeDialog />
      <StoreStatusDialog status={status} settings={settings} />
      <FloatingCart />
      <BottomNav />
      <RealtimeRefresh channel="store-sync" tables={['store_settings', 'brands', 'products', 'promotions']} />
    </CartProvider>
  );
}
