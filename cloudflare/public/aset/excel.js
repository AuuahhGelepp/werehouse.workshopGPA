// Membaca lembar DB dan TRANSAKSI langsung di browser, sebaris demi sebaris, tanpa pustaka luar.

export class Salah extends Error {}

const MASUK_AKAL = { kode: 60, brand: 150, part_no: 150, satuan: 30, lokasi: 200, kelas: 80 };
const POTONG = { no_po: 200, unit: 200, penerima: 200, devisi: 200, storeman: 200, keperluan: 500, catatan: 500 };

const lepas = s => s
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, h, d, n) => (n ? { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[n.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : Number(d))))
  .replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const atribut = (s, n) => s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`))?.[1];
const teksDari = s => lepas([...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));

/** Daftar isi zip: nama berkas menjadi fungsi yang mengalirkan isinya. */
async function bukaZip(blob) {
  const ekor = new DataView(await blob.slice(Math.max(0, blob.size - 65558)).arrayBuffer());
  let p = ekor.byteLength - 22;
  while (p >= 0 && ekor.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error('bukan zip');
  const mulai = ekor.getUint32(p + 16, true), d = new DataView(await blob.slice(mulai, mulai + ekor.getUint32(p + 12, true)).arrayBuffer());
  const isi = new Map();
  for (let i = 0; i + 46 <= d.byteLength && d.getUint32(i, true) === 0x02014b50;) {
    const [cara, padat, n, x, k, letak] = [d.getUint16(i + 10, true), d.getUint32(i + 20, true), d.getUint16(i + 28, true), d.getUint16(i + 30, true), d.getUint16(i + 32, true), d.getUint32(i + 42, true)];
    isi.set(new TextDecoder().decode(new Uint8Array(d.buffer, i + 46, n)), async () => {
      const h = new DataView(await blob.slice(letak, letak + 30).arrayBuffer()), awal = letak + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const s = blob.slice(awal, awal + padat).stream();
      return cara === 8 ? s.pipeThrough(new DecompressionStream('deflate-raw')) : s;
    });
    i += 46 + n + x + k;
  }
  return isi;
}

/** Mengalirkan [nomor baris, isi antara <row> dan </row>]. */
async function* barisXml(aliran) {
  const r = aliran.pipeThrough(new TextDecoderStream()).getReader();
  let sisa = '', nomor = 0;
  try {
    for (;;) {
      const { done, value } = await r.read();
      if (value) sisa += value;
      let p = 0;
      for (;;) {
        const a = sisa.indexOf('<row', p);
        if (a < 0) { p = Math.max(p, sisa.length - 4); break; }
        const b = sisa.indexOf('>', a);
        if (b < 0) { p = a; break; }
        const kepala = sisa.slice(a + 4, b);
        if (kepala.endsWith('/')) { nomor = Number(atribut(kepala, 'r') ?? nomor + 1); p = b + 1; continue; }
        const c = sisa.indexOf('</row>', b);
        if (c < 0) { p = a; break; }
        nomor = Number(atribut(kepala, 'r') ?? nomor + 1);
        yield [nomor, sisa.slice(b + 1, c)];
        p = c + 6;
      }
      sisa = sisa.slice(p);
      if (done) return;
    }
  } finally { await r.cancel().catch(() => {}); }
}

const kolomKe = r => { let n = 0; for (const c of r) { const k = c.charCodeAt(0); if (k < 65 || k > 90) break; n = n * 26 + k - 64; } return n - 1; };

/** Gaya sel mana yang berarti tanggal. */
function gayaTanggal(xml) {
  const buatan = new Map([...xml.matchAll(/<numFmt\s([^>]*)>/g)].map(m => [atribut(m[1], 'numFmtId'), lepas(atribut(m[1], 'formatCode') ?? '')]));
  const isi = xml.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/)?.[0] ?? '';
  return [...isi.matchAll(/<xf\s([^>]*)>/g)].map(m => {
    const id = atribut(m[1], 'numFmtId') ?? '0', n = Number(id), f = buatan.get(id);
    if (f !== undefined) return /[ymdhs]/i.test(f.replace(/"[^"]*"|\\.|\[[^\]]*\]|_./g, '')) && !/^general$/i.test(f);
    return (n >= 14 && n <= 22) || (n >= 45 && n <= 47);
  });
}

function bacaSel(xml, teksBersama, tanggal) {
  const isi = [];
  let ke = -1;
  for (const [, a, dalam] of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const r = atribut(a, 'r');
    ke = r ? kolomKe(r) : ke + 1;
    if (dalam === undefined) continue;
    const jenis = atribut(a, 't') ?? 'n';
    if (jenis === 'inlineStr') { isi[ke] = teksDari(dalam); continue; }
    const v = dalam.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1];
    if (v === undefined || v === '') continue;
    if (jenis === 's') isi[ke] = teksBersama[Number(v)] ?? '';
    else if (jenis === 'str') isi[ke] = lepas(v);
    else if (jenis === 'b' || jenis === 'e') isi[ke] = null;
    else if (jenis === 'd') isi[ke] = new Date(v);
    else {
      const n = Number(v);
      // 25569 = 1 Januari 1970 menurut Excel.
      isi[ke] = tanggal[Number(atribut(a, 's') ?? 0)] ? new Date(Math.round((n - 25569) * 86400) * 1000) : n;
    }
  }
  return isi;
}

/** Isi sel menjadi teks bersih. Angka 0 dan #N/A di berkas ini berarti kosong. */
export function rapi(v) {
  if (v === null || v === undefined || v === 0 || typeof v === 'boolean') return '';
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
  if (typeof v === 'number' && !Number.isInteger(v)) v = Number(v.toPrecision(14));
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s === '0' || s === '-' || s.startsWith('#') ? '' : s;
}
const kunci = v => [...rapi(v).toUpperCase()].slice(0, 250).join('');
const angka = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const judulkan = s => s.toLowerCase().replace(/(^|[^\p{L}\p{M}'’.:·])(['’.:·]*)(\p{L})/gu, (_, a, t, b) => a + t + b.toUpperCase());
const potong = (o, batas) => { for (const k in batas) o[k] = [...o[k]].slice(0, batas[k]).join(''); return o; };

/** Kolom dicari lewat judulnya, jadi urutan kolom boleh berubah. Judul kedua yang sama menjadi "judul#2". */
async function* lembar(buka, nama, wajib, teksBersama, tanggal) {
  if (!buka) throw new Salah(`Lembar "${nama}" tidak ada di berkas ini.`);
  let posisi = null;
  for await (const [n, xml] of barisXml(await buka())) {
    const isi = bacaSel(xml, teksBersama, tanggal);
    if (!posisi) {
      posisi = {};
      const urut = {};
      for (let i = 0; i < isi.length; i++) {
        const j = rapi(isi[i]).toLowerCase();
        urut[j] = (urut[j] ?? 0) + 1;
        posisi[urut[j] === 1 ? j : `${j}#${urut[j]}`] = i;
      }
      const kurang = wajib.filter(k => !(k in posisi));
      if (kurang.length) throw new Salah(`Kolom ${kurang.join(', ')} tidak ada di lembar "${nama}".`);
      continue;
    }
    yield [n, k => isi[posisi[k]]];
  }
}

/** @returns {{barang: object[], transaksi: object[], temuan: [string, ?string, string][]}} */
export async function bacaExcel(blob, dasar = 'qty') {
  let zip, buku, hubungan, teksBersama = [], tanggal = [];
  try {
    zip = await bukaZip(blob);
    const teks = async n => (zip.has(n) ? new Response(await zip.get(n)()).text() : '');
    [buku, hubungan] = [await teks('xl/workbook.xml'), await teks('xl/_rels/workbook.xml.rels')];
    if (!buku) throw new Error('bukan xlsx');
    tanggal = gayaTanggal(await teks('xl/styles.xml'));
    teksBersama = [...(await teks('xl/sharedStrings.xml')).matchAll(/<si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => teksDari(m[1] ?? ''));
  } catch (e) {
    throw new Salah('Berkas tidak bisa dibaca. Pastikan formatnya .xlsx dan tidak berkata sandi.', { cause: e });
  }
  const letak = new Map([...hubungan.matchAll(/<Relationship\s([^>]*)>/g)].map(m => [atribut(m[1], 'Id'), atribut(m[1], 'Target')]));
  const buka = new Map([...buku.matchAll(/<sheet\s([^>]*)>/g)].map(m => {
    const t = letak.get(atribut(m[1], 'r:id')) ?? '';
    return [lepas(atribut(m[1], 'name') ?? ''), zip.get(t.startsWith('/') ? t.slice(1) : `xl/${t}`)];
  }));

  const barang = new Map(), transaksi = [], temuan = [], kembar = new Map();
  for await (const [n, k] of lembar(buka.get('DB'), 'DB', ['item code', 'description', 'satuan', 'min'], teksBersama, tanggal)) {
    const id = kunci(k('description'));
    if (!id) continue;
    const kode = rapi(k('item code')), brand = kunci(k('brand/pemasok'));
    if (barang.has(id)) { temuan.push(['nama_ganda', id, `Tertulis lagi di baris ${n} lembar DB, kode ${kode || 'kosong'}, brand ${brand || 'kosong'}`]); continue; }
    barang.set(id, potong({
      kunci: id, nama: [...rapi(k('description'))].slice(0, 250).join(''), kode: kode || rapi(k('material code yy')), brand, part_no: rapi(k('part number')), satuan: kunci(k('satuan')),
      lokasi: rapi(k('location')), kelas: kunci(k('class 1')), kritis: kunci(k('critical')) === 'CRITICAL', min: angka(k('min')), maks: angka(k('max')),
    }, MASUK_AKAL));
  }
  for await (const [n, k] of lembar(buka.get('TRANSAKSI'), 'TRANSAKSI', ['code', 'tanggal', 'nama material', 'qty', 'transaksi'], teksBersama, tanggal)) {
    const id = kunci(k('nama material'));
    if (!id) continue;
    const kode = kunci(k('code')), tgl = k('tanggal'), qty = angka(k('qty'));
    if (!['IN', 'OUT'].includes(kode) || !(tgl instanceof Date) || Number.isNaN(tgl.getTime()) || qty === null || qty < 0) {
      temuan.push(['dilewati', null, `Baris ${n} TRANSAKSI dilewati: kode "${kode}", tanggal "${rapi(tgl)}", qty "${rapi(k('qty'))}"`]);
      continue;
    }
    if (!barang.has(id)) {
      temuan.push(['tak_ada_db', id, `Dipakai di baris ${n} TRANSAKSI, tetapi tidak ada di lembar DB`]);
      barang.set(id, potong({
        kunci: id, nama: [...rapi(k('nama material'))].slice(0, 250).join(''), kode: rapi(k('material code')), brand: kunci(k('brand')), part_no: rapi(k('part number')), satuan: kunci(k('satuan')),
        lokasi: '', kelas: '', kritis: false, min: null, maks: null,
      }, MASUK_AKAL));
    }
    const keluar = kode === 'OUT', excel = angka(k('transaksi')) ?? 0, awal = !keluar && kunci(k('note')) === 'STOCK OPNAME UNTUK STOCK AWAL';
    const t = potong({
      jenis: keluar ? 'KELUAR' : 'MASUK', awal, tanggal: rapi(tgl), kunci_barang: id,
      qty: dasar === 'transaksi' ? (keluar ? -excel : excel) : qty, qty_asli: qty, qty_excel: excel,
      no_dok: keluar ? rapi(k('no gi')) : rapi(k('no gr/gt/ti accurate')) || rapi(k('no gr/gt/ti yy')),
      no_po: rapi(k('no po')) || rapi(k('po yy')), unit: kunci(k('kode unit')), penerima: kunci(k('penerima')), devisi: kunci(k('devisi')), storeman: judulkan(rapi(k('storeman'))),
      keperluan: rapi(k('keterangan#2')) || rapi(k('peruntuk')), catatan: rapi(k('note')) || rapi(k('keterangan')), baris: n,
    }, POTONG);
    transaksi.push(t);

    // Hanya baris bernomor dokumen yang bisa disebut kembar; tanpa nomor, isi yang sama bisa wajar.
    if (t.no_dok && !awal) {
      const tanda = JSON.stringify({ ...t, baris: 0, qty_excel: 0, qty: 0 }), dulu = kembar.get(tanda);
      if (dulu) temuan.push(['kembar', id, `Baris ${n}: ${kode} ${rapi(qty) || 0} pada ${t.tanggal}, dokumen ${t.no_dok}, sama persis dengan baris ${dulu}`]);
      else kembar.set(tanda, n);
    }
  }
  if (!transaksi.length) throw new Salah('Tidak ada transaksi yang bisa dibaca di berkas ini.');

  const pemakai = Map.groupBy([...barang.values()].filter(b => b.kode), b => b.kode);
  for (const [kode, isi] of pemakai) if (isi.length > 1) for (const b of isi) temuan.push(['kode_ganda', b.kunci, `Kode ${kode} dipakai ${isi.length} barang`]);
  return { barang: [...barang.values()], transaksi, temuan };
}
