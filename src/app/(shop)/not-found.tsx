import Link from 'next/link';
import { EmptyState, btn } from '@/components/ui';

export default function NotFound() {
  return <EmptyState title="Halaman tidak ditemukan" text="Mungkin menu ini sudah tidak tersedia." action={<Link href="/brand" className={btn.primary}>Lihat brand</Link>} />;
}
