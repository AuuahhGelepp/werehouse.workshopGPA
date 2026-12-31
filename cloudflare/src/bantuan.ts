/** Kesalahan yang pesannya ditujukan untuk pengguna. */
export class Salah extends Error {}

export type Baris = Record<string, any>;

export const STATUS: Record<string, string> = { aman: 'Aman', order: 'Perlu order', habis: 'Habis', minus: 'Minus' };
export const PERAN: Record<string, string> = {
  viewer: 'Viewer: hanya melihat', editor: 'Editor: mencatat barang', admin: 'Admin: mencatat, impor Excel, dan mengatur pengguna',
};
export const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** 1234.5 menjadi "1.234,5". */
export function angka(v: unknown, desimal = 3): string {
  const [bulat, pecah = ''] = Math.abs(Number(v)).toFixed(desimal).split('.');
  const sisa = pecah.replace(/0+$/, '');
  const s = bulat.replace(/\B(?=(\d{3})+$)/g, '.') + (sisa && ',' + sisa);
  return Number(v) < 0 && s !== '0' ? '-' + s : s;
}

/** Angka untuk diisikan kembali ke formulir. */
export const angkaIsian = (v: unknown) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

export const tanggal = (s: string | null | undefined) => (s ? `${Number(s.slice(8, 10))} ${BULAN[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '-');

const jam = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jayapura', dateStyle: 'short', timeStyle: 'medium' });
/** Waktu Papua, "2026-12-31 14:05:09". */
export const sekarang = () => jam.format(new Date());
export const hariIni = () => sekarang().slice(0, 10);

export const besar = (s: string) => s.toUpperCase();
export const judulkan = (s: string) => s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
export const bulat3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;

export function qty(s: unknown): number {
  const t = String(s ?? '').trim().replace(',', '.');
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(t) || Number(t) === 0) throw new Salah('Jumlah harus angka lebih dari 0, misalnya 12 atau 2,5 (tanpa titik ribuan).');
  return Number(t);
}
