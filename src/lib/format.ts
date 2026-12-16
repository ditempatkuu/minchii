export const rupiah = (n: number | null | undefined) =>
  'Rp' + Math.round(n ?? 0).toLocaleString('id-ID');

/** Harga asli yang dicoret: hanya jika lebih mahal dari harga jual. */
export const strikePrice = (price: number, reference?: number | null) =>
  reference != null && reference > price ? reference : null;

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const TZ = 'Asia/Jakarta';

export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('id-ID', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';

export const fmtTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '-';

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }) : '-';

/** Normalisasi nomor WA di sisi klien (validasi final tetap di database). */
export function normalizeWa(input: string): string | null {
  let d = input.replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^628\d{7,12}$/.test(d) ? d : null;
}

export const minutesLabel = (m: number) =>
  m <= 0 ? 'siap' : m < 60 ? `±${m} mnt` : `±${Math.floor(m / 60)} jam ${m % 60 ? (m % 60) + ' mnt' : ''}`.trim();

export const DAY_NAMES: Record<string, string> = {
  '1': 'Senin', '2': 'Selasa', '3': 'Rabu', '4': 'Kamis', '5': 'Jumat', '6': 'Sabtu', '7': 'Minggu',
};

/** Pesan error Supabase/Postgres → teks yang ramah. */
export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Koneksi bermasalah. Coba lagi ya.';
  if (/JWT|session/i.test(m)) return 'Sesi berakhir, silakan login ulang.';
  return m;
}
