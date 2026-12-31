// Menjalankan aplikasi di runtime Cloudflare lokal dengan database sementara, lalu mencobanya lewat HTTP.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { unstable_dev } from 'wrangler';

let w, B, folder;
const hari = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jayapura' }).format(new Date());
const uuid = () => crypto.randomUUID();

class Orang {
  kue = {};
  async minta(alamat, isi, kepala = {}) {
    const badan = isi === undefined || typeof isi === 'string' ? isi : new URLSearchParams(Object.entries(isi).flatMap(([k, v]) => [v].flat().map(x => [k, String(x)])));
    const r = await fetch(B + alamat, { method: isi === undefined ? 'GET' : 'POST', body: badan, redirect: 'manual', headers: { Cookie: Object.entries(this.kue).map(([k, v]) => `${k}=${v}`).join('; '), ...(isi !== undefined && { Origin: B }), ...kepala } });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split(/=(.*)/s); if (v) this.kue[k] = v; else delete this.kue[k]; }
    const data = Buffer.from(await r.arrayBuffer());
    return { status: r.status, ke: r.headers.get('Location'), teks: data.toString(), data, tipe: r.headers.get('Content-Type') ?? '' };
  }
  masuk = (email, password) => this.minta('/login', { email, password });
}
const admin = new Orang(), editor = new Orang(), viewer = new Orang();

const brg = (nama, x = {}) => ({ kunci: nama.toUpperCase(), nama, kode: '', brand: '', part_no: '', satuan: 'PCS', lokasi: '', kelas: '', kritis: false, min: null, maks: null, ...x });
const trx = (jenis, kunci_barang, qty, x = {}) => ({ jenis, awal: false, tanggal: '2026-07-24', kunci_barang, qty, qty_asli: qty, qty_excel: jenis === 'MASUK' ? qty : -qty, no_dok: '', no_po: '', unit: '', penerima: '', devisi: '', storeman: '', keperluan: '', catatan: '', baris: 2, ...x });
const EXCEL = {
  berkas: 'a.xlsx', temuan: [['kode_ganda', 'OLI', 'Kode 101 dipakai 2 barang']],
  barang: [brg('BAUT M8', { kode: '101', lokasi: 'RAK 1', min: 20 }), brg('Oli', { kode: '101', satuan: 'LTR' }), brg('Filter', { kode: '7', min: 5 })],
  transaksi: [trx('MASUK', 'BAUT M8', 10, { awal: true }), trx('MASUK', 'BAUT M8', 5), trx('KELUAR', 'BAUT M8', 3), trx('KELUAR', 'OLI', 1, { qty_excel: -209 })],
};
const muat = (x, o = admin) => o.minta('/impor', JSON.stringify(x), { 'Content-Type': 'application/json' });
const cari = async q => JSON.parse((await admin.minta('/api/barang?q=' + encodeURIComponent(q))).teks);
const stok = async nama => (await cari(nama)).find(b => b.nama.toUpperCase() === nama.toUpperCase());
const bppb = (o, id, qty, x = {}) => o.minta('/bppb/baru', { kunci: uuid(), tanggal: hari, storeman: 'Jian', penerima: 'Yusuf', keperluan: 'uji', unit: '', devisi: '', 'barang_id[]': id, 'qty[]': qty, ...x });
const terima = (o, id, qty, x = {}) => o.minta('/masuk', { kunci: uuid(), tanggal: hari, storeman: 'Jian', barang_id: id, qty, no_dok: '', no_po: '', catatan: '', ...x });

before(async () => {
  folder = mkdtempSync(join(tmpdir(), 'gudang-uji-'));
  w = await unstable_dev('cloudflare/src/index.ts', { config: 'wrangler.jsonc', persistTo: folder, vars: { KODE_PASANG: 'kode-uji', WORKSHOP: 'Uji', DASAR_HITUNG: 'qty' }, logLevel: 'error', ip: '127.0.0.1', experimental: { disableExperimentalWarning: true } });
  B = `http://127.0.0.1:${w.port}`;
}, { timeout: 60_000 });
after(async () => { await w?.stop(); rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

test('admin pertama perlu kode pemasangan', async () => {
  const isi = { nama: 'Admin', email: 'Admin@Contoh.test', password: 'rahasia-123' };
  assert.equal((await admin.minta('/')).ke, '/login');
  assert.equal((await admin.minta('/login')).ke, '/pasang');
  assert.equal((await admin.minta('/pasang', { ...isi, kode: 'salah' })).status, 422);
  assert.equal((await admin.minta('/pasang', { ...isi, kode: 'kode-uji' }, { Origin: 'https://jahat.test' })).status, 403);
  assert.equal((await admin.minta('/pasang', { ...isi, kode: 'kode-uji' })).ke, '/');
  assert.equal((await new Orang().minta('/pasang')).ke, '/login');
  assert.equal((await new Orang().minta('/pasang', { ...isi, email: 'x@y.zz', kode: 'kode-uji' })).ke, '/login');
  assert.equal((await admin.minta('/')).ke, '/impor');
});

test('impor dan hitungan stok', async () => {
  assert.equal((await muat({ barang: [], transaksi: [], temuan: [] })).status, 422);
  assert.equal((await muat(EXCEL)).status, 200);
  assert.equal((await stok('BAUT M8')).akhir, 12);
  assert.equal((await stok('Oli')).akhir, -1);
  // Kiriman rusak di tengah jalan tidak mengubah apa pun.
  assert.equal((await muat({ ...EXCEL, transaksi: [trx('MASUK', 'BAUT M8', 99), trx('MASUK', 'TIDAK ADA', 1)] })).status, 422);
  assert.equal((await stok('BAUT M8')).akhir, 12);
});

test('peran', async () => {
  for (const p of ['editor', 'viewer']) assert.equal((await admin.minta('/pengguna', { nama: p, email: `${p}@contoh.test`, password: 'rahasia-456', peran: p })).ke, '/pengguna');
  assert.equal((await editor.masuk('EDITOR@contoh.test', 'rahasia-456')).ke, '/');
  assert.equal((await viewer.masuk('viewer@contoh.test', 'rahasia-456')).ke, '/');
  const v = await viewer.minta('/');
  assert.match(v.teks, /hanya bisa melihat data/);
  assert.doesNotMatch(v.teks, /Buat BPPB/);
  assert.doesNotMatch((await viewer.minta('/masuk')).teks, /Catat barang masuk/);
  for (const u of ['/bppb/baru', '/stok/baru', '/impor', '/pengguna']) assert.equal((await viewer.minta(u)).status, 403, u);
  for (const u of ['/bppb/baru', '/masuk', '/stok/baru', '/stok/1', '/bppb/1/batal', '/masuk/1/batal', '/impor', '/pengguna', '/pengguna/1', '/pengguna/1/hapus']) assert.equal((await viewer.minta(u, {})).status, 403, u);
  for (const u of ['/impor', '/pengguna', '/pengguna/1', '/pengguna/1/hapus']) assert.equal((await editor.minta(u, { peran: 'admin' })).status, 403, u);
  assert.equal((await new Orang().minta('/api/barang?q=a')).status, 401);
  assert.equal((await admin.minta('/pengguna/1', { peran: 'viewer', password: '' })).status, 422); // admin terakhir
});

test('BPPB', async () => {
  const { id } = await stok('BAUT M8'), kunci = uuid();
  const a = await bppb(editor, [id, ''], ['2,5', ''], { kunci });
  assert.match(a.ke, /^\/bppb\/\d+$/);
  assert.equal((await bppb(editor, id, '2,5', { kunci })).ke, a.ke); // klik ganda
  assert.equal((await stok('BAUT M8')).akhir, 9.5);
  for (const [i, q] of [[[id, id], ['5', '5']], [id, '0'], [id, '1.000,5'], ['', '3'], ['99999', '1'], ['', '']]) assert.equal((await bppb(editor, i, q)).status, 422, `${i} ${q}`);
  const gagal = await bppb(editor, id, '99', { penerima: 'Tetap ada' });
  assert.match(gagal.teks, /tersedia 9,5 PCS/);
  assert.match(gagal.teks, /value="Tetap ada"/);
  assert.equal((await bppb(editor, id, '1', { tanggal: '2999-01-01' })).status, 422);
  const b = await bppb(editor, id, '1', { penerima: '<script>x' }), cetak = (await editor.minta(b.ke)).teks;
  assert.match(cetak, /BPPB\/GDG\/\d{6}\/0002/);
  assert.match(cetak, /&lt;SCRIPT&gt;/);
  assert.doesNotMatch(cetak, /<SCRIPT>/);
  for (const x of [a, b, a]) assert.equal((await editor.minta(x.ke + '/batal', {})).ke, x.ke);
  assert.equal((await stok('BAUT M8')).akhir, 12);
});

test('dua puluh BPPB bersamaan tidak membuat stok minus', async () => {
  const { id } = await stok('BAUT M8');
  const r = await Promise.all(Array.from({ length: 20 }, () => bppb(editor, id, '1')));
  assert.equal(r.filter(x => x.status === 303).length, 12);
  assert.equal(new Set(r.filter(x => x.ke).map(x => x.ke)).size, 12);
  assert.equal((await stok('BAUT M8')).akhir, 0);
  await Promise.all(r.filter(x => x.ke).map(x => editor.minta(x.ke + '/batal', {})));
  assert.equal((await stok('BAUT M8')).akhir, 12);
});

test('barang masuk dan pembatalannya', async () => {
  const { id } = await stok('Oli'), kunci = uuid();
  for (const _ of [1, 2]) assert.equal((await terima(editor, id, '5', { kunci })).ke, '/masuk');
  assert.equal((await stok('Oli')).akhir, 4);
  const batal = (await editor.minta('/masuk')).teks.match(/\/masuk\/\d+\/batal/)[0];
  await bppb(editor, id, '4');
  assert.match((await editor.minta(batal, {})).teks, /sudah dipakai/);
  assert.equal((await editor.minta('/masuk/1/batal', {})).status, 422); // dari Excel
  assert.equal((await stok('Oli')).akhir, 0);
});

test('barang baru dan unduhan bukan rumus', async () => {
  assert.match((await editor.minta('/stok/baru', { nama: '=1+1', satuan: 'pcs' })).ke, /^\/stok\/\d+$/);
  assert.equal((await editor.minta('/stok/baru', { nama: ' =1+1 ', satuan: 'pcs' })).status, 422);
  const r = await editor.minta('/stok?unduh=1&q=%3D1');
  assert.equal(r.data.readUInt32LE(0), 0x04034b50);
  assert.match(r.teks, />=1\+1<\/t>/);
  assert.doesNotMatch(r.teks, /<f>/);
});

test('semua halaman terbuka', async () => {
  const { id } = await stok('BAUT M8');
  for (const u of ['/', '/stok', '/stok?q=baut+rak&status=order', '/stok?q=%25', "/stok?q='", `/stok?q=${'x'.repeat(200)}`, '/stok?hal=999', '/stok?hal=-1', `/stok/${id}`, '/stok/baru', '/masuk', `/masuk?barang=${id}`, '/bppb', '/bppb?dari=salah', `/bppb/baru?barang=${id}`, '/unit', '/cek', '/impor', '/pengguna', '/akun', '/stok?unduh=1', '/bppb?unduh=1', '/masuk?unduh=1', '/cek?unduh=1', '/aset/gaya.css']) {
    assert.equal((await admin.minta(u)).status, 200, u);
  }
  assert.equal((await admin.minta('/stok/99999')).status, 404);
  assert.match((await admin.minta('/stok?q=baut+rak')).teks, /1 dari 4 item/);
  assert.equal((await cari('101')).length, 2);
});

test('impor ulang mempertahankan catatan aplikasi', async () => {
  const { id } = await stok('BAUT M8');
  await bppb(editor, id, '2');
  assert.equal((await editor.minta(`/stok/${id}`, { lokasi: 'RAK 9', min: '1', maks: '' })).ke, `/stok/${id}`);
  const x = { ...EXCEL, temuan: [], barang: [EXCEL.barang[0]], transaksi: [trx('MASUK', 'BAUT M8', 50)] };
  assert.equal((await muat(x)).status, 200);
  const b = await stok('BAUT M8');
  assert.deepEqual([b.id, b.akhir, b.lokasi], [id, 48, 'RAK 9']);
  assert.equal(await stok('Filter'), undefined); // tidak ada lagi di Excel dan belum pernah dipakai
  assert.ok(await stok('Oli')); // masih punya catatan aplikasi
  assert.equal((await muat({ ...x, hapusAplikasi: true })).status, 200);
  assert.equal((await stok('BAUT M8')).akhir, 50);
});

test('ganti kata sandi, sesi, dan batas percobaan', async () => {
  const lain = new Orang();
  await lain.masuk('viewer@contoh.test', 'rahasia-456');
  assert.equal((await viewer.minta('/akun', { lama: 'salah', password: 'baru-789-x', ulang: 'baru-789-x' })).status, 422);
  assert.equal((await viewer.minta('/akun', { lama: 'rahasia-456', password: 'baru-789-x', ulang: 'baru-789-x' })).ke, '/akun');
  assert.equal((await viewer.minta('/')).status, 200);
  assert.equal((await lain.minta('/')).ke, '/login'); // sesi di perangkat lain berakhir
  await viewer.minta('/logout', {});
  assert.equal((await viewer.minta('/')).ke, '/login');
  for (let i = 0; i < 5; i++) assert.equal((await viewer.masuk('viewer@contoh.test', 'salah-sekali')).status, 422);
  assert.match((await viewer.masuk('viewer@contoh.test', 'baru-789-x')).teks, /Terlalu banyak percobaan/);
  const id = (await admin.minta('/pengguna')).teks.match(/editor@contoh\.test[\s\S]*?\/pengguna\/(\d+)"/)[1];
  assert.equal((await admin.minta(`/pengguna/${id}/hapus`, {})).ke, '/pengguna');
  assert.equal((await editor.minta('/')).ke, '/login');
});
