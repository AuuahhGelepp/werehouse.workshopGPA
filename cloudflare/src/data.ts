import { type Baris, Salah, besar, bulat3, angka, qty, sekarang } from './bantuan';

const SKEMA = `
CREATE TABLE IF NOT EXISTS pengguna (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nama TEXT NOT NULL, email TEXT NOT NULL UNIQUE, garam TEXT NOT NULL, sandi TEXT NOT NULL,
  peran TEXT NOT NULL CHECK (peran IN ('viewer', 'editor', 'admin')));
CREATE TABLE IF NOT EXISTS sesi (kunci TEXT PRIMARY KEY, user_id INTEGER NOT NULL, sampai INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS barang (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kunci TEXT NOT NULL UNIQUE, -- nama huruf besar; Excel mencocokkan barang lewat nama
  nama TEXT NOT NULL, kode TEXT NOT NULL DEFAULT '', brand TEXT NOT NULL DEFAULT '', part_no TEXT NOT NULL DEFAULT '',
  satuan TEXT NOT NULL DEFAULT '', lokasi TEXT NOT NULL DEFAULT '', kelas TEXT NOT NULL DEFAULT '', kritis INTEGER NOT NULL DEFAULT 0,
  min REAL, maks REAL,
  diubah INTEGER NOT NULL DEFAULT 0, -- lokasi dan batas diubah di aplikasi; impor tidak menimpanya
  sumber TEXT NOT NULL DEFAULT 'excel',
  -- Ringkasan transaksi, diisi oleh hitung(). Tanpa ini setiap halaman harus membaca seluruh transaksi.
  awal REAL NOT NULL DEFAULT 0, masuk REAL NOT NULL DEFAULT 0, keluar REAL NOT NULL DEFAULT 0, n_keluar INTEGER NOT NULL DEFAULT 0, terakhir TEXT);
CREATE TABLE IF NOT EXISTS nomor_bppb (awalan TEXT PRIMARY KEY, akhir INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS bppb (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nomor TEXT NOT NULL UNIQUE, tanggal TEXT NOT NULL, unit TEXT NOT NULL, penerima TEXT NOT NULL,
  devisi TEXT NOT NULL, keperluan TEXT NOT NULL, storeman TEXT NOT NULL,
  kunci TEXT NOT NULL UNIQUE, -- mencegah klik ganda tercatat dua kali
  user_id INTEGER, batal INTEGER NOT NULL DEFAULT 0, dibuat TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS transaksi (
  id INTEGER PRIMARY KEY AUTOINCREMENT, jenis TEXT NOT NULL CHECK (jenis IN ('MASUK', 'KELUAR')), awal INTEGER NOT NULL DEFAULT 0, tanggal TEXT NOT NULL,
  barang_id INTEGER NOT NULL REFERENCES barang (id), qty REAL NOT NULL,
  qty_asli REAL, qty_excel REAL, -- kolom Qty dan kolom Transaksi (bertanda) di Excel
  no_dok TEXT NOT NULL DEFAULT '', no_po TEXT NOT NULL DEFAULT '', unit TEXT NOT NULL DEFAULT '', penerima TEXT NOT NULL DEFAULT '',
  devisi TEXT NOT NULL DEFAULT '', storeman TEXT NOT NULL DEFAULT '', keperluan TEXT NOT NULL DEFAULT '', catatan TEXT NOT NULL DEFAULT '',
  sumber TEXT NOT NULL, baris INTEGER, bppb_id INTEGER, user_id INTEGER, kunci TEXT, batal INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS t_barang ON transaksi (barang_id);
CREATE INDEX IF NOT EXISTS t_tanggal ON transaksi (jenis, tanggal);
CREATE INDEX IF NOT EXISTS t_bppb ON transaksi (bppb_id) WHERE bppb_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS t_kunci ON transaksi (kunci) WHERE kunci IS NOT NULL;
CREATE INDEX IF NOT EXISTS t_app ON transaksi (batal) WHERE sumber = 'app';
CREATE TABLE IF NOT EXISTS temuan (id INTEGER PRIMARY KEY, jenis TEXT NOT NULL, barang_id INTEGER, uraian TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS impor (id INTEGER PRIMARY KEY, waktu TEXT NOT NULL, berkas TEXT NOT NULL, transaksi INTEGER NOT NULL, barang INTEGER NOT NULL);
CREATE VIEW IF NOT EXISTS stok AS
  SELECT x.*, CASE WHEN akhir < 0 THEN 'minus' WHEN min IS NOT NULL AND akhir < min THEN 'order' WHEN akhir = 0 THEN 'habis' ELSE 'aman' END AS status
  FROM (SELECT b.*, ROUND(b.awal + b.masuk - b.keluar, 3) AS akhir FROM barang b) x;
`;

/** Semua perubahan data gudang lewat kelas ini. */
export class Data {
  /** Hasil hitungan mahal, disimpan di memori sampai data berubah. */
  private ingat = new Map<string, unknown>();

  constructor(private storage: DurableObjectStorage) {
    storage.sql.exec(SKEMA);
  }

  q(sql: string, ...isi: unknown[]): Baris[] {
    return this.storage.sql.exec(sql, ...(isi as SqlStorageValue[])).toArray();
  }

  satu = (sql: string, ...isi: unknown[]): Baris | undefined => this.q(sql, ...isi)[0];

  /** Semua perubahan tersimpan, atau tidak sama sekali. */
  bersama<T>(f: () => T): T {
    try {
      return this.storage.transactionSync(f);
    } finally {
      for (const k of this.ingat.keys()) if (!k.startsWith('excel:')) this.ingat.delete(k);
    }
  }

  /** Nama berawalan "excel:" bertahan sampai impor berikutnya. */
  simpanan<T>(nama: string, f: () => T): T {
    if (!this.ingat.has(nama)) this.ingat.set(nama, f());
    return this.ingat.get(nama) as T;
  }

  /** Nilai unik sebuah kolom, untuk saran isian dan saringan. */
  pilihan(kolom: 'brand' | 'kelas' | 'storeman' | 'unit' | 'devisi'): string[] {
    const isi = this.simpanan(`excel:pilihan-${kolom}`, () => new Set(
      this.q(`SELECT DISTINCT ${kolom} AS v FROM ${kolom === 'brand' || kolom === 'kelas' ? 'barang' : 'transaksi'} WHERE ${kolom} <> ''`).map(r => r.v as string)));
    return [...isi].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }

  private tambahPilihan(isi: Record<string, string>) {
    for (const [k, v] of Object.entries(isi)) if (v) (this.ingat.get(`excel:pilihan-${k}`) as Set<string> | undefined)?.add(v);
  }

  /** Menghitung ulang ringkasan stok, untuk barang tertentu atau semuanya. */
  private hitung(ids?: number[]) {
    const saring = ids ? 'WHERE b.id IN (SELECT value FROM json_each(?))' : '';
    this.q(`UPDATE barang SET awal = x.a, masuk = x.m, keluar = x.k, n_keluar = x.n, terakhir = x.t
      FROM (SELECT b.id,
          ROUND(COALESCE(SUM(CASE WHEN t.awal = 1 THEN t.qty END), 0), 3) AS a,
          ROUND(COALESCE(SUM(CASE WHEN t.jenis = 'MASUK' AND t.awal = 0 THEN t.qty END), 0), 3) AS m,
          ROUND(COALESCE(SUM(CASE WHEN t.jenis = 'KELUAR' THEN t.qty END), 0), 3) AS k,
          COUNT(CASE WHEN t.jenis = 'KELUAR' THEN 1 END) AS n, MAX(t.tanggal) AS t
        FROM barang b LEFT JOIN transaksi t ON t.barang_id = b.id AND t.batal = 0 ${saring} GROUP BY b.id) x
      WHERE barang.id = x.id AND (barang.awal, barang.masuk, barang.keluar, barang.n_keluar, barang.terakhir) IS NOT (x.a, x.m, x.k, x.n, x.t)`,
      ...(ids ? [JSON.stringify(ids)] : []));
  }

  /** Mengganti data dari Excel. Catatan yang dibuat di aplikasi dipertahankan kecuali hapusAplikasi. */
  impor(x: any): [number, number] {
    const teks = (v: unknown, maks: number) => (typeof v === 'string' ? v.slice(0, maks) : '');
    const angkaAtau = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    if (!Array.isArray(x?.barang) || !Array.isArray(x.transaksi) || !Array.isArray(x.temuan) || !x.barang.length || !x.transaksi.length) {
      throw new Salah('Tidak ada transaksi yang bisa dibaca di berkas ini.');
    }
    this.bersama(() => {
      this.q(`DELETE FROM transaksi ${x.hapusAplikasi === true ? '' : "WHERE sumber = 'excel'"}`);
      if (x.hapusAplikasi === true) this.q('DELETE FROM bppb');
      this.q('DELETE FROM temuan');

      const ada = new Set<string>();
      for (const b of x.barang) {
        const kunci = teks(b.kunci, 250);
        if (!kunci) throw new Salah('Data barang tidak lengkap.');
        ada.add(kunci);
        // Lokasi dan batas yang sudah diubah di aplikasi tidak ditimpa.
        this.q(`INSERT INTO barang (kunci, nama, kode, brand, part_no, satuan, lokasi, kelas, kritis, min, maks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (kunci) DO UPDATE SET nama = excluded.nama, kode = excluded.kode, brand = excluded.brand, part_no = excluded.part_no, satuan = excluded.satuan,
            lokasi = IIF(diubah, lokasi, excluded.lokasi), kelas = excluded.kelas, kritis = excluded.kritis, min = IIF(diubah, min, excluded.min), maks = IIF(diubah, maks, excluded.maks), sumber = 'excel'
          WHERE (nama, kode, brand, part_no, satuan, kelas, kritis, sumber) IS NOT (excluded.nama, excluded.kode, excluded.brand, excluded.part_no, excluded.satuan, excluded.kelas, excluded.kritis, 'excel')
            OR (NOT diubah AND (lokasi, min, maks) IS NOT (excluded.lokasi, excluded.min, excluded.maks))`,
          kunci, teks(b.nama, 250), teks(b.kode, 60), teks(b.brand, 150), teks(b.part_no, 150), teks(b.satuan, 30), teks(b.lokasi, 200), teks(b.kelas, 80), b.kritis ? 1 : 0, angkaAtau(b.min), angkaAtau(b.maks));
      }
      const id = new Map<string, number>(this.q('SELECT id, kunci FROM barang').map(r => [r.kunci, r.id]));

      for (const t of x.transaksi) {
        const b = id.get(t.kunci_barang);
        const n = angkaAtau(t.qty);
        if (!b || n === null || !['MASUK', 'KELUAR'].includes(t.jenis) || !/^\d{4}-\d\d-\d\d$/.test(t.tanggal)) throw new Salah(`Baris ${Number(t.baris)} TRANSAKSI tidak bisa dimuat.`);
        this.q(`INSERT INTO transaksi (jenis, awal, tanggal, barang_id, qty, qty_asli, qty_excel, no_dok, no_po, unit, penerima, devisi, storeman, keperluan, catatan, baris, sumber)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'excel')`,
          t.jenis, t.awal ? 1 : 0, t.tanggal, b, n, angkaAtau(t.qty_asli), angkaAtau(t.qty_excel), teks(t.no_dok, 5000), teks(t.no_po, 200), teks(t.unit, 200), teks(t.penerima, 200),
          teks(t.devisi, 200), teks(t.storeman, 200), teks(t.keperluan, 500), teks(t.catatan, 500), angkaAtau(t.baris));
      }
      const hilang = [...id].filter(([k]) => !ada.has(k)).map(([, v]) => v);
      this.q(`DELETE FROM barang WHERE sumber = 'excel' AND id IN (SELECT value FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM transaksi WHERE barang_id = barang.id)`, JSON.stringify(hilang));
      for (const t of x.temuan) this.q('INSERT INTO temuan (jenis, barang_id, uraian) VALUES (?, ?, ?)', teks(t[0], 20), id.get(t[1]) ?? null, teks(t[2], 490));
      this.q('INSERT INTO impor (waktu, berkas, transaksi, barang) VALUES (?, ?, ?, ?)', sekarang(), teks(x.berkas, 240), x.transaksi.length, x.barang.length);
      this.hitung();
    });
    this.ingat.clear();
    return [x.transaksi.length, x.barang.length];
  }

  catatMasuk(d: Record<string, string>, user: number) {
    const n = qty(d.qty);
    this.bersama(() => {
      if (!/^\d+$/.test(d.barang_id) || !this.satu('SELECT 1 FROM barang WHERE id = ?', Number(d.barang_id))) throw new Salah('Pilih barang dari daftar yang muncul saat mengetik.');
      // Kunci yang sama berarti formulir terkirim dua kali; cukup dicatat sekali.
      if (this.satu('SELECT 1 FROM transaksi WHERE kunci = ?', d.kunci)) return;
      this.q(`INSERT INTO transaksi (jenis, tanggal, barang_id, qty, no_dok, no_po, storeman, catatan, sumber, user_id, kunci) VALUES ('MASUK', ?, ?, ?, ?, ?, ?, ?, 'app', ?, ?)`,
        d.tanggal, Number(d.barang_id), n, d.no_dok, d.no_po, d.storeman, d.catatan, user, d.kunci);
      this.hitung([Number(d.barang_id)]);
    });
    this.tambahPilihan({ storeman: d.storeman });
  }

  /** Semua barang keluar bersama, atau tidak sama sekali. */
  buatBppb(d: Record<string, string>, baris: [string, string][], user: number): number {
    const minta = new Map<number, number>();
    for (const [id, q] of baris) {
      if (!id.trim() && !q.trim()) continue;
      if (!/^\d{1,15}$/.test(id)) throw new Salah('Pilih barang dari daftar yang muncul saat mengetik.');
      minta.set(Number(id), bulat3((minta.get(Number(id)) ?? 0) + qty(q)));
    }
    if (!minta.size) throw new Salah('Tambahkan minimal satu barang.');
    const isi = { unit: besar(d.unit), penerima: besar(d.penerima), devisi: besar(d.devisi), keperluan: d.keperluan, storeman: d.storeman };

    const id = this.bersama(() => {
      const ada = this.satu('SELECT id FROM bppb WHERE kunci = ?', d.kunci);
      if (ada) return ada.id as number; // klik ganda
      for (const [id, q] of minta) {
        const b = this.satu('SELECT nama, satuan, akhir FROM stok WHERE id = ?', id);
        if (!b) throw new Salah('Pilih barang dari daftar yang muncul saat mengetik.');
        if (q > b.akhir) throw new Salah(`Stok ${b.nama} tidak cukup: tersedia ${angka(b.akhir)} ${b.satuan}.`);
      }
      const awalan = `BPPB/GDG/${d.tanggal.slice(0, 7).replace('-', '')}/`;
      const n = this.satu('INSERT INTO nomor_bppb (awalan, akhir) VALUES (?, 1) ON CONFLICT (awalan) DO UPDATE SET akhir = akhir + 1 RETURNING akhir', awalan)!.akhir;
      const nomor = awalan + String(n).padStart(4, '0');
      const kolom = [isi.unit, isi.penerima, isi.devisi, isi.keperluan, isi.storeman];
      const bppb = this.satu('INSERT INTO bppb (nomor, tanggal, unit, penerima, devisi, keperluan, storeman, kunci, user_id, dibuat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
        nomor, d.tanggal, ...kolom, d.kunci, user, sekarang())!.id as number;
      for (const [id, q] of minta) {
        this.q(`INSERT INTO transaksi (jenis, tanggal, barang_id, qty, no_dok, unit, penerima, devisi, keperluan, storeman, sumber, bppb_id, user_id) VALUES ('KELUAR', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'app', ?, ?)`,
          d.tanggal, id, q, nomor, ...kolom, bppb, user);
      }
      this.hitung([...minta.keys()]);
      return bppb;
    });
    this.tambahPilihan({ storeman: isi.storeman, unit: isi.unit, devisi: isi.devisi });
    return id;
  }

  batalkanBppb(id: number) {
    this.bersama(() => {
      if (!this.q('UPDATE bppb SET batal = 1 WHERE id = ? AND batal = 0 RETURNING id', id).length) return;
      this.q('UPDATE transaksi SET batal = 1 WHERE bppb_id = ?', id);
      this.hitung(this.q('SELECT DISTINCT barang_id FROM transaksi WHERE bppb_id = ?', id).map(r => r.barang_id));
    });
  }

  batalkanMasuk(id: number) {
    this.bersama(() => {
      const t = this.satu("SELECT barang_id, qty FROM transaksi WHERE id = ? AND sumber = 'app' AND jenis = 'MASUK' AND batal = 0", id);
      if (!t) throw new Salah('Hanya barang masuk yang dicatat di aplikasi yang bisa dibatalkan.');
      if (this.satu('SELECT akhir FROM stok WHERE id = ?', t.barang_id)!.akhir < t.qty) throw new Salah('Tidak bisa dibatalkan karena barangnya sudah dipakai.');
      this.q('UPDATE transaksi SET batal = 1 WHERE id = ?', id);
      this.hitung([t.barang_id]);
    });
  }

  tambahBarang(b: Baris): number {
    const id = this.bersama(() => {
      if (this.satu('SELECT 1 FROM barang WHERE kunci = ?', besar(b.nama))) throw new Salah('Barang dengan nama ini sudah ada.');
      return this.satu(`INSERT INTO barang (kunci, nama, kode, brand, part_no, satuan, lokasi, min, maks, diubah, sumber) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'app') RETURNING id`,
        besar(b.nama), b.nama, b.kode, besar(b.brand), b.part_no, besar(b.satuan), b.lokasi, b.min, b.maks)!.id as number;
    });
    this.tambahPilihan({ brand: besar(b.brand) });
    return id;
  }

  ubahBatas(id: number, b: Baris) {
    this.bersama(() => this.q('UPDATE barang SET lokasi = ?, min = ?, maks = ?, diubah = 1 WHERE id = ?', b.lokasi, b.min, b.maks, id));
  }
}
