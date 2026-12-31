import { DurableObject } from 'cloudflare:workers';
import { Akun } from './akun';
import { type Baris, Salah, hariIni, qty } from './bantuan';
import { Data } from './data';
import * as H from './halaman';
import { Aman, html } from './html';

interface Lingkungan {
  GUDANG: DurableObjectNamespace<Gudang>;
  WORKSHOP: string;
  DASAR_HITUNG: string;
  KODE_PASANG?: string;
}

const ke = (alamat: string, ok = '') => new Response(null, { status: 303, headers: { Location: alamat, ...(ok && { 'Set-Cookie': `pesan=${encodeURIComponent(ok)}; Path=/; Max-Age=60; HttpOnly; SameSite=Lax` }) } });
const tampil = (a: Aman, status = 200) => new Response(a.s, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const pesan = (judul: string, status: number, isi = '') => tampil(H.tamu(judul, html`<h1>${judul}</h1><p>${isi}</p><p><a href="/">Kembali ke halaman awal</a></p>`), status);
const kue = (r: Request, n: string) => r.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(n + '='))?.slice(n.length + 1) ?? '';

/** Membaca isian: dirapikan, diperiksa wajib atau tidaknya, dan panjangnya. Tanda * berarti wajib. */
function baca<K extends string>(f: FormData, aturan: Record<K, [label: string, maks: number]>): Record<K, string> {
  const d = {} as Record<K, string>;
  for (const [k, [label, maks]] of Object.entries(aturan) as [K, [string, number]][]) {
    const v = f.get(k), s = typeof v === 'string' ? v.trim() : '', nama = label.replace('*', '');
    if (label.endsWith('*') && !s) throw new Salah(`${nama} wajib diisi.`);
    if (s.length > maks) throw new Salah(`${nama} terlalu panjang, maksimal ${maks} huruf.`);
    d[k] = s;
  }
  return d;
}
function periksaCatatan(d: { kunci: string; tanggal: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(d.kunci)) throw new Salah('Muat ulang halaman, lalu isi lagi.');
  const t = new Date(`${d.tanggal}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(d.tanggal) || Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== d.tanggal || d.tanggal <= '2000-01-01') throw new Salah('Tanggal tidak benar.');
  if (d.tanggal > hariIni()) throw new Salah('Tanggal tidak boleh melewati hari ini.');
}
const BATAS: Record<'lokasi' | 'min' | 'maks', [string, number]> = { lokasi: ['Lokasi', 200], min: ['Stok minimum', 20], maks: ['Stok maksimum', 20] };
function bacaBatas(d: { lokasi: string; min: string; maks: string }) {
  const n = (s: string, label: string) => {
    if (!s) return null;
    if (s === '0') return 0;
    try { return qty(s); } catch { throw new Salah(`${label} harus angka, atau dikosongkan.`); }
  };
  return { lokasi: d.lokasi, min: n(d.min, 'Stok minimum'), maks: n(d.maks, 'Stok maksimum') };
}

/** Seluruh aplikasi berjalan di satu objek ini, jadi perubahan stok selalu diproses satu per satu. */
export class Gudang extends DurableObject<Lingkungan> {
  private db: Data;
  private akun: Akun;

  constructor(ctx: DurableObjectState, env: Lingkungan) {
    super(ctx, env);
    this.db = new Data(ctx.storage);
    this.akun = new Akun(this.db);
  }

  async fetch(r: Request): Promise<Response> {
    let j: Response;
    try {
      j = await this.layani(r);
    } catch (e) {
      console.error(e);
      j = pesan('Terjadi kesalahan', 500, 'Coba lagi. Bila terus terjadi, hubungi admin.');
    }
    const h = new Headers(j.headers);
    h.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Referrer-Policy', 'same-origin');
    h.set('Cache-Control', 'private, no-store');
    return new Response(j.body, { status: j.status, headers: h });
  }

  private async layani(r: Request): Promise<Response> {
    const url = new URL(r.url), p = url.pathname, kirim = r.method === 'POST', aman = url.protocol === 'https:';
    if (!kirim && r.method !== 'GET' && r.method !== 'HEAD') return pesan('Tidak didukung', 405);
    // Formulir hanya diterima dari halaman aplikasi ini sendiri.
    if (kirim && r.headers.get('Origin') !== url.origin) return pesan('Permintaan ditolak', 403, 'Kirim formulir dari halaman aplikasi.');

    const namaKue = aman ? '__Host-sesi' : 'sesi', token = kue(r, namaKue), ip = r.headers.get('CF-Connecting-IP') ?? '';
    const kueSesi = (t: string) => `${namaKue}=${t}; Path=/; Max-Age=${t ? 28800 : 0}; HttpOnly; SameSite=Lax${aman ? '; Secure' : ''}`;
    const dengan = (j: Response, c: string) => { j.headers.append('Set-Cookie', c); return j; };
    const sesi = await this.akun.siapa(token);

    if (p === '/login' || p === '/pasang') {
      if (sesi) return ke('/');
      const kosong = this.akun.kosong(), f = kirim ? await r.formData() : null;
      if (kosong !== (p === '/pasang')) return ke(kosong ? '/pasang' : '/login');
      if (!f) return tampil(kosong ? H.formPasang(!!this.env.KODE_PASANG, '', null) : H.formMasuk('', ''));
      try {
        const t = kosong
          ? await this.akun.pasang(baca(f, { kode: ['Kode pemasangan*', 200], nama: ['Nama*', 80], email: ['Email*', 190], password: ['Kata sandi*', 200] }), this.env.KODE_PASANG ?? '', ip)
          : await this.akun.masuk(String(f.get('email') ?? '').slice(0, 200), String(f.get('password') ?? '').slice(0, 200).trim(), ip);
        return dengan(ke('/'), kueSesi(t));
      } catch (e) {
        if (!(e instanceof Salah)) throw e;
        return tampil(kosong ? H.formPasang(!!this.env.KODE_PASANG, e.message, f) : H.formMasuk(e.message, String(f.get('email') ?? '')), 422);
      }
    }
    if (!sesi) return p.startsWith('/api/') || (kirim && p === '/impor') ? Response.json({ salah: 'Sesi habis. Masuk lagi.' }, { status: 401 }) : ke('/login');
    if (kirim && p === '/logout') { await this.akun.keluar(token); return dengan(ke('/login'), kueSesi('')); }

    const k: H.Kini = { url, user: sesi.user, ok: '', salah: '', lama: null, db: this.db, env: this.env };
    try { k.ok = decodeURIComponent(kue(r, 'pesan')); } catch { /* kue rusak diabaikan */ }
    let j = kirim ? await this.simpan(r, k, token) : this.lihat(k);
    if (j instanceof Aman) {
      j = tampil(j);
      if (k.ok) dengan(j, 'pesan=; Path=/; Max-Age=0');
    }
    return sesi.perpanjang ? dengan(j, kueSesi(token)) : j;
  }

  private boleh(u: Baris, peran: 'editor' | 'admin') {
    return u.peran === 'admin' || (peran === 'editor' && u.peran === 'editor');
  }

  private lihat(k: H.Kini): Aman | Response {
    const p = k.url.pathname, tolak = () => pesan('Tidak diizinkan', 403, 'Akun Anda tidak punya akses ke halaman ini.'), tiada = () => pesan('Tidak ditemukan', 404);
    if (p === '/akun') return H.akun(k);
    if (p === '/impor' || p === '/pengguna') return this.boleh(k.user, 'admin') ? (p === '/impor' ? H.impor(k) : H.pengguna(k)) : tolak();
    // Sebelum Excel pertama dimuat belum ada yang bisa ditampilkan.
    if (!this.db.satu('SELECT 1 FROM impor LIMIT 1')) return this.boleh(k.user, 'admin') ? ke('/impor') : pesan('Data belum dimuat', 200, 'Minta admin memuat Excel lebih dulu.');
    if (p === '/stok/baru' || p === '/bppb/baru') return this.boleh(k.user, 'editor') ? (p === '/stok/baru' ? H.barangBaru(k) : H.bppbBaru(k)) : tolak();
    const m = p.match(/^\/(stok|bppb)\/(\d{1,15})$/);
    if (m) return (m[1] === 'stok' ? H.lihatBarang : H.cetakBppb)(k, Number(m[2])) ?? tiada();
    switch (p) {
      case '/': return H.dashboard(k);
      case '/stok': return H.stok(k);
      case '/masuk': return H.masuk(k);
      case '/bppb': return H.registerBppb(k);
      case '/unit': return H.unit(k);
      case '/cek': return H.cek(k);
      case '/api/barang': return Response.json(H.saranBarang(k));
    }
    return tiada();
  }

  private async simpan(r: Request, k: H.Kini, token: string): Promise<Response> {
    const { db, akun } = this, u = k.user, p = k.url.pathname, m = p.match(/^\/(stok|bppb|masuk|pengguna)\/(\d{1,15})(?:\/(batal|hapus))?$/), id = Number(m?.[2]);
    const jalur = m ? `/${m[1]}/#${m[3] ? '/' + m[3] : ''}` : p;
    const admin = ['/impor', '/pengguna', '/pengguna/#', '/pengguna/#/hapus'].includes(jalur);
    if (jalur !== '/akun' && !this.boleh(u, admin ? 'admin' : 'editor')) return pesan('Tidak diizinkan', 403, 'Akun Anda tidak punya akses untuk ini.');

    if (jalur === '/impor') {
      try {
        const [t, b] = db.impor(await r.json().catch(() => null));
        return Response.json({ transaksi: t, barang: b });
      } catch (e) {
        if (!(e instanceof Salah)) throw e;
        return Response.json({ salah: e.message }, { status: 422 });
      }
    }
    const f = await r.formData();
    // Bila gagal, halaman asalnya ditampilkan lagi berikut isian yang sudah diketik.
    let asal: () => Aman | Response | null = () => null;
    try {
      switch (jalur) {
        case '/akun': {
          asal = () => H.akun(k);
          const d = baca(f, { lama: ['Kata sandi lama*', 200], password: ['Kata sandi baru*', 200], ulang: ['Ulangan kata sandi*', 200] });
          await akun.gantiSandi(u, d.lama, d.password, d.ulang, token);
          return ke('/akun', 'Kata sandi diganti.');
        }
        case '/pengguna': {
          asal = () => H.pengguna(k);
          const d = baca(f, { nama: ['Nama*', 80], email: ['Email*', 190], password: ['Kata sandi*', 200], peran: ['Peran*', 10] });
          await akun.buat(d, d.peran);
          return ke('/pengguna', 'Pengguna ditambahkan.');
        }
        case '/pengguna/#': {
          asal = () => H.pengguna({ ...k, lama: null });
          const d = baca(f, { peran: ['Peran*', 10], password: ['Kata sandi', 200] });
          return ke('/pengguna', `Akun ${await akun.ubah(id, d.peran, d.password, token)} diperbarui.`);
        }
        case '/pengguna/#/hapus':
          asal = () => H.pengguna({ ...k, lama: null });
          return ke('/pengguna', `Akun ${akun.hapus(id)} dihapus. Catatan yang pernah dibuatnya tetap ada.`);
        case '/stok/baru': {
          asal = () => H.barangBaru(k);
          const d = baca(f, { nama: ['Nama*', 200], kode: ['Kode', 40], brand: ['Brand', 80], part_no: ['Part number', 80], satuan: ['Satuan*', 20], ...BATAS });
          return ke(`/stok/${db.tambahBarang({ ...d, nama: d.nama.replace(/\s+/g, ' '), ...bacaBatas(d) })}`, 'Barang ditambahkan. Isi stoknya lewat Barang Masuk.');
        }
        case '/stok/#':
          if (!db.satu('SELECT 1 FROM barang WHERE id = ?', id)) return pesan('Tidak ditemukan', 404);
          asal = () => H.lihatBarang(k, id);
          db.ubahBatas(id, bacaBatas(baca(f, BATAS)));
          return ke(`/stok/${id}`, 'Lokasi dan batas stok disimpan.');
        case '/masuk': {
          asal = () => H.masuk(k);
          const d = baca(f, { kunci: ['Kunci*', 36], tanggal: ['Tanggal*', 10], storeman: ['Storeman*', 80], barang_id: ['Barang*', 15], qty: ['Jumlah*', 20], no_dok: ['Nomor GR', 80], no_po: ['Nomor PO', 80], catatan: ['Catatan', 300] });
          periksaCatatan(d);
          db.catatMasuk(d, u.id);
          return ke('/masuk', 'Barang masuk dicatat.');
        }
        case '/masuk/#/batal':
          asal = () => H.masuk({ ...k, lama: null });
          db.batalkanMasuk(id);
          return ke('/masuk', 'Barang masuk dibatalkan.');
        case '/bppb/baru': {
          asal = () => H.bppbBaru(k);
          const d = baca(f, { kunci: ['Kunci*', 36], tanggal: ['Tanggal*', 10], storeman: ['Storeman*', 80], penerima: ['Penerima*', 80], unit: ['Kode unit', 80], devisi: ['Devisi', 80], keperluan: ['Keperluan*', 200] });
          periksaCatatan(d);
          const barang = f.getAll('barang_id[]').map(String), jumlah = f.getAll('qty[]').map(String);
          if (barang.length > 100 || barang.length !== jumlah.length) throw new Salah('Maksimal 100 barang dalam satu BPPB.');
          return ke(`/bppb/${db.buatBppb(d, barang.map((b, i) => [b, jumlah[i]]), u.id)}`);
        }
        case '/bppb/#/batal':
          asal = () => H.cetakBppb(k, id);
          db.batalkanBppb(id);
          return ke(`/bppb/${id}`, 'BPPB dibatalkan dan stoknya dikembalikan.');
      }
      return pesan('Tidak ditemukan', 404);
    } catch (e) {
      if (!(e instanceof Salah)) throw e;
      [k.salah, k.ok, k.lama] = [e.message, '', f];
      const a = asal();
      return a instanceof Aman ? tampil(a, 422) : pesan(e.message, 422);
    }
  }
}

export default {
  fetch: (r, env) => env.GUDANG.get(env.GUDANG.idFromName('gudang'), { locationHint: 'apac' }).fetch(r),
} satisfies ExportedHandler<Lingkungan>;
