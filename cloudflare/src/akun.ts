import type { Data } from './data';
import { type Baris, PERAN, Salah } from './bantuan';

const LAMA_SESI = 8 * 3600_000;
const heks = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('');
const acak = (n: number) => heks(crypto.getRandomValues(new Uint8Array(n)));
const sidik = async (s: string) => heks(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

/** PBKDF2-SHA256 600.000 putaran, dibagi enam karena Workers membatasi 100.000 per panggilan. */
async function acakSandi(sandi: string, garam: string): Promise<string> {
  const kode = new TextEncoder();
  let hasil: Uint8Array<ArrayBuffer> = kode.encode(sandi), g: Uint8Array<ArrayBuffer> = kode.encode(garam);
  for (let i = 0; i < 6; i++) {
    const k = await crypto.subtle.importKey('raw', hasil, 'PBKDF2', false, ['deriveBits']);
    g = kode.encode(`${garam}:${i}`);
    hasil = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: g, iterations: 100_000 }, k, 256));
  }
  return heks(hasil);
}

function samaPersis(a: string, b: string): boolean {
  let beda = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return beda === 0;
}

export class Akun {
  private gagal = new Map<string, { n: number; sampai: number }>();
  constructor(private db: Data) {}

  kosong = () => !this.db.satu('SELECT 1 FROM pengguna LIMIT 1');

  /** Lima kesalahan per menit untuk satu email atau kode dari satu alamat. */
  private async batasi<T>(kunci: string, f: () => Promise<T | null>, pesan: string): Promise<T> {
    const kini = Date.now();
    for (const [k, v] of this.gagal) if (v.sampai < kini) this.gagal.delete(k);
    const c = this.gagal.get(kunci) ?? { n: 0, sampai: kini + 60_000 };
    if (c.n >= 5) throw new Salah(`Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil((c.sampai - kini) / 1000)} detik.`);
    // Dihitung sebelum diperiksa, supaya percobaan bersamaan tidak lolos.
    c.n++;
    this.gagal.set(kunci, c);
    const hasil = await f();
    if (hasil === null) throw new Salah(pesan);
    this.gagal.delete(kunci);
    return hasil;
  }

  masuk(email: string, sandi: string, ip: string): Promise<string> {
    const e = email.trim().toLowerCase();
    return this.batasi(`${e}|${ip}`, async () => {
      const u = this.db.satu('SELECT * FROM pengguna WHERE email = ?', e);
      // Email yang tidak ada tetap dihitung, supaya waktunya tidak membocorkan email terdaftar.
      const cocok = samaPersis(await acakSandi(sandi, u?.garam ?? 'tidak-ada'), u?.sandi ?? '');
      return u && cocok ? this.bukaSesi(u.id) : null;
    }, 'Email atau kata sandi salah.');
  }

  private async bukaSesi(id: number): Promise<string> {
    const token = acak(32), kunci = await sidik(token);
    this.db.q('DELETE FROM sesi WHERE sampai < ?', Date.now());
    this.db.q('INSERT INTO sesi (kunci, user_id, sampai) VALUES (?, ?, ?)', kunci, id, Date.now() + LAMA_SESI);
    return token;
  }

  /** Pemilik sesi; "perpanjang" berarti cookie perlu dikirim ulang. */
  async siapa(token: string): Promise<{ user: Baris; perpanjang: boolean } | null> {
    if (!/^[0-9a-f]{64}$/.test(token)) return null;
    const kunci = await sidik(token), kini = Date.now();
    const user = this.db.satu('SELECT p.id, p.nama, p.email, p.peran, s.sampai FROM sesi s JOIN pengguna p ON p.id = s.user_id WHERE s.kunci = ? AND s.sampai > ?', kunci, kini);
    if (!user) return null;
    const perpanjang = user.sampai - kini < LAMA_SESI - 1800_000;
    if (perpanjang) this.db.q('UPDATE sesi SET sampai = ? WHERE kunci = ?', kini + LAMA_SESI, kunci);
    return { user, perpanjang };
  }

  async keluar(token: string) {
    this.db.q('DELETE FROM sesi WHERE kunci = ?', await sidik(token));
  }

  /** Admin pertama hanya bisa dibuat oleh pemegang KODE_PASANG. */
  async pasang(d: Record<string, string>, kode: string, ip: string): Promise<string> {
    await this.batasi(`pasang|${ip}`, async () => (kode && samaPersis(await sidik(d.kode), await sidik(kode)) ? true : null), 'Kode pemasangan salah.');
    const id = await this.buat(d, 'admin', true);
    return this.bukaSesi(id);
  }

  async buat(d: Record<string, string>, peran: string, pertama = false): Promise<number> {
    this.periksaSandi(d.password);
    if (!(peran in PERAN)) throw new Salah('Pilih peran.');
    const email = d.email.trim().toLowerCase(), garam = acak(16);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Salah('Email tidak benar.');
    const sandi = await acakSandi(d.password, garam);
    if (pertama && !this.kosong()) throw new Salah('Admin sudah ada.');
    if (this.db.satu('SELECT 1 FROM pengguna WHERE email = ?', email)) throw new Salah('Email ini sudah dipakai.');
    return this.db.satu('INSERT INTO pengguna (nama, email, garam, sandi, peran) VALUES (?, ?, ?, ?, ?) RETURNING id', d.nama, email, garam, sandi, peran)!.id;
  }

  private periksaSandi(s: string) {
    if (s.length < 8 || s.length > 200) throw new Salah('Kata sandi minimal 8 huruf.');
  }

  async gantiSandi(user: Baris, lama: string, baru: string, ulang: string, token: string) {
    this.periksaSandi(baru);
    if (baru !== ulang) throw new Salah('Ulangan kata sandi tidak sama.');
    const u = this.db.satu('SELECT garam, sandi FROM pengguna WHERE id = ?', user.id)!;
    await this.batasi(`ganti|${user.id}`, async () => (samaPersis(await acakSandi(lama, u.garam), u.sandi) ? true : null), 'Kata sandi lama salah.');
    await this.simpanSandi(user.id, baru);
    this.db.q('DELETE FROM sesi WHERE user_id = ? AND kunci <> ?', user.id, await sidik(token));
  }

  private async simpanSandi(id: number, baru: string) {
    const garam = acak(16), sandi = await acakSandi(baru, garam);
    this.db.q('UPDATE pengguna SET garam = ?, sandi = ? WHERE id = ?', garam, sandi, id);
  }

  private jagaAdmin(u: Baris, peran: string | null) {
    if (u.peran === 'admin' && peran !== 'admin' && this.db.satu("SELECT COUNT(*) AS n FROM pengguna WHERE peran = 'admin'")!.n === 1) throw new Salah('Harus ada minimal satu admin.');
  }

  async ubah(id: number, peran: string, sandi: string, token: string): Promise<string> {
    if (!(peran in PERAN)) throw new Salah('Pilih peran.');
    if (sandi) this.periksaSandi(sandi);
    const u = this.db.satu('SELECT * FROM pengguna WHERE id = ?', id);
    if (!u) throw new Salah('Akun ini sudah tidak ada.');
    this.jagaAdmin(u, peran);
    this.db.q('UPDATE pengguna SET peran = ? WHERE id = ?', peran, id);
    if (sandi) {
      await this.simpanSandi(id, sandi);
      this.db.q('DELETE FROM sesi WHERE user_id = ? AND kunci <> ?', id, await sidik(token));
    }
    return u.nama;
  }

  hapus(id: number): string {
    const u = this.db.satu('SELECT * FROM pengguna WHERE id = ?', id);
    if (!u) throw new Salah('Akun ini sudah tidak ada.');
    this.jagaAdmin(u, null);
    this.db.q('DELETE FROM sesi WHERE user_id = ?', id);
    this.db.q('DELETE FROM pengguna WHERE id = ?', id);
    return u.nama;
  }
}
