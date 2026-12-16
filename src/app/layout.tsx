import type { Metadata, Viewport } from 'next';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/sniglet/400.css';
import '@fontsource/sniglet/800.css';
import '@fontsource/patrick-hand/400.css';
import './globals.css';
import { ToastProvider } from '@/components/Toast';
import { FloatingDecor } from '@/components/FloatingDecor';
import { THEME_INIT } from '@/components/ThemeToggle';

const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://minchii.my.id';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'MINCHII — jasa order minuman multi-brand', template: '%s · MINCHII' },
  description: 'Jasa order minuman dari Kopi Kenangan, Fore, Chagee, Tomoro, dan Mixue. Pilih outlet, customisasi menu, delivery atau pickup, bayar via WhatsApp atau online.',
  openGraph: { title: 'MINCHII', description: 'Jasa order minuman favorit dari banyak brand ♡', url: site, siteName: 'MINCHII', locale: 'id_ID', type: 'website' },
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = { themeColor: '#F7B8D0', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_INIT }} /></head>
      <body>
        <FloatingDecor />
        <div className="relative z-10"><ToastProvider>{children}</ToastProvider></div>
      </body>
    </html>
  );
}
