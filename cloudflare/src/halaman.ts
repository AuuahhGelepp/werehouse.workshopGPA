import type { Data } from './data';
import { type Baris, BULAN, PERAN, STATUS, angka, angkaIsian, hariIni, judulkan, tanggal } from './bantuan';
import { Aman, barangInput, html, ikon, kepala, lencana, logo, pilih, saran, teks } from './html';
import { xlsx } from './xlsx';

/** Satu permintaan: siapa, alamatnya, dan isian yang gagal disimpan bila ada. */
export interface Kini {
  url: URL;
  user: Baris;
  ok: string;
  salah: string;
  lama: FormData | null;
  db: Data;
  env: { WORKSHOP: string; DASAR_HITUNG: string };
}

const PER_HALAMAN = 100;
export const bisaCatat = (u: Baris) => u.peran !== 'viewer';
const isian = (k: Kini, n: string) => (k.url.searchParams.get(n) ?? '').trim().slice(0, 100);
const lama = (k: Kini, n: string, bawaan = '') => { const v = k.lama?.get(n); return typeof v === 'string' ? v : bawaan; };
const tautan = (u: string, q: Record<string, string>) => `${u}?${new URLSearchParams(q)}`;
const kosongkan = (v: unknown) => v || '-';

const pesan = (k: { ok: string; salah: string }) => html`${k.ok && html`<p class="pesan ok" role="status">${k.ok}</p>`}${k.salah && html`<p class="pesan salah" role="alert">${k.salah}</p>`}`;
const kepalaHtml = (judul: string, js = false) => html`<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${judul} - Gudang GPA</title><meta name="theme-color" content="#0a2e1f"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/aset/ikon-180.png"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/aset/gaya.css">${js && html`<script src="/aset/gudang.js" defer></script><script src="/aset/impor.js" type="module"></script>`}</head>`;

export function tamu(judul: string, isi: Aman, k = { ok: '', salah: '' }): Aman {
  return html`${kepalaHtml(judul)}<body class="masuk"><main>${logo}${pesan(k)}${isi}</main></body></html>`;
}

function dasar(k: Kini, judul: string, isi: Aman): Aman {
  const p = k.url.pathname, u = k.user;
  const menu = (ke: string, i: string, label: string, aktif = p === ke) => html`<a href="${ke}"${aktif && html` aria-current="page"`}>${ikon(i)}${label}</a>`;
  const impor = k.db.satu('SELECT waktu FROM impor ORDER BY id DESC LIMIT 1');
  return html`${kepalaHtml(judul, true)}
<body data-cari="/api/barang"><aside>${logo}<nav aria-label="Menu utama"><h2>Gudang</h2>
${menu('/', 'grafik', 'Dashboard Gudang')}${menu('/bppb', 'berkas', 'Register BPPB', /^\/bppb(\/\d+)?$/.test(p))}${bisaCatat(u) && menu('/bppb/baru', 'pena', 'Buat BPPB')}${menu('/stok', 'kotak', 'Stok Sparepart', p.startsWith('/stok'))}${menu('/masuk', 'masuk', 'Barang Masuk')}
<h2>Data</h2>${menu('/unit', 'truk', 'Pemakaian Unit')}${menu('/cek', 'cek', 'Cek Data')}${u.peran === 'admin' && [menu('/impor', 'unggah', 'Impor Excel'), menu('/pengguna', 'orang', 'Pengguna')]}</nav>
<div class="akun"><div><a href="/akun">${u.email}</a><br>peran: ${u.peran}</div><form method="post" action="/logout"><button class="tombol">Keluar</button></form></div></aside>
<main>${!bisaCatat(u) && html`<p class="pesan info">Akun Anda hanya bisa melihat data. Minta admin mengubah peran menjadi editor.</p>`}${pesan(k)}
${isi}
${impor && html`<footer><span>Workshop: <b>${k.env.WORKSHOP}</b></span><span>Data sampai: <b>${tanggal(sampai(k.db))}</b></span><span>Excel dimuat: <b>${tanggal(impor.waktu)} ${impor.waktu.slice(11, 16)}</b></span></footer>`}</main></body></html>`;
}

const sampai = (db: Data): string | null => db.simpanan('sampai', () => {
  const t = ['MASUK', 'KELUAR'].map(j => db.satu('SELECT tanggal FROM transaksi WHERE jenis = ? AND batal = 0 ORDER BY tanggal DESC LIMIT 1', j)?.tanggal ?? '');
  return (t[0] > t[1] ? t[0] : t[1]) || null;
});

/** Setiap kata pencarian harus ada di salah satu kolom. */
function cari(q: string, kolom: string[]): [string, string[]] {
  const kata = q.split(/\s+/).filter(Boolean), gabung = `LOWER(${kolom.join(` || CHAR(10) || `)})`;
  return [kata.map(() => ` AND INSTR(${gabung}, LOWER(?)) > 0`).join(''), kata];
}

/** Mengambil satu halaman sekaligus jumlah seluruhnya. */
function halaman(k: Kini, kolom: string, dari: string, urut: string, isi: unknown[]) {
  const ke = Math.max(1, Math.min(1e6, Math.floor(Number(isian(k, 'hal'))) || 1));
  const rows = k.db.q(`SELECT ${kolom}, COUNT(*) OVER () AS total_ ${dari} ORDER BY ${urut} LIMIT ${PER_HALAMAN} OFFSET ${(ke - 1) * PER_HALAMAN}`, ...isi);
  const total: number = rows[0]?.total_ ?? (ke > 1 ? k.db.satu(`SELECT COUNT(*) AS n FROM (SELECT ${kolom} ${dari})`, ...isi)!.n : 0);
  const akhir = Math.ceil(total / PER_HALAMAN);
  const alamat = (n: number) => { const p = new URLSearchParams(k.url.search); p.set('hal', String(n)); return `${k.url.pathname}?${p}`; };
  const nav = akhir > 1 && html`<nav class="hal" aria-label="Halaman">${ke > 1 && html`<a class="tombol" href="${alamat(Math.min(ke - 1, akhir))}">Sebelumnya</a>`}<span>Halaman ${ke} dari ${akhir}</span>${ke < akhir && html`<a class="tombol" href="${alamat(ke + 1)}">Berikutnya</a>`}</nav>`;
  return { rows, total, nav };
}

const unduhan = (k: Kini) => { const p = new URLSearchParams(k.url.search); p.delete('hal'); p.set('unduh', '1'); return `${k.url.pathname}?${p}`; };
function unduh(nama: string, judul: string[], baris: Iterable<(string | number | null)[]>): Response {
  return new Response(xlsx(nama, judul, baris) as Uint8Array<ArrayBuffer>, {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${nama} ${hariIni()}.xlsx"` },
  });
}
const tabel = (judul: unknown, baris: Aman[], kolom: number, kosong = 'Tidak ada yang cocok.') =>
  html`<table><thead><tr>${judul}</tr></thead><tbody>${baris.length ? baris : html`<tr><td colspan="${kolom}">${kosong}</td></tr>`}</tbody></table>`;
const keBarang = (id: unknown, nama: unknown) => html`<a href="/stok/${id}">${nama}</a>`;

/** Barang yang kolom Qty dan Transaksi-nya di Excel tidak sama. */
const BERTANDA = "ROUND(CASE t.jenis WHEN 'MASUK' THEN t.qty_asli ELSE -t.qty_asli END, 3)";
const beda = (db: Data) => db.simpanan('excel:beda', () => db.q(`SELECT b.id, b.nama, SUM(ROUND(t.qty_excel, 3) <> ${BERTANDA}) AS baris, ROUND(SUM(t.qty_excel), 3) AS excel, ROUND(SUM(${BERTANDA}), 3) AS hitung
  FROM transaksi t JOIN barang b ON b.id = t.barang_id WHERE t.sumber = 'excel' GROUP BY b.id HAVING baris > 0`)
  .sort((a, b) => Math.abs(b.excel - b.hitung) - Math.abs(a.excel - a.hitung) || (a.nama < b.nama ? -1 : 1)));

export function dashboard(k: Kini): Aman {
  const isi = k.db.simpanan('dashboard', () => {
    const { db } = k, status: Record<string, number> = {}, perKelas: Record<string, number> = {};
    let total = 0, tanpaMin = 0, tanpaGerak = 0, diam = 0;
    for (const r of db.q('SELECT status, kelas, COUNT(*) AS n, SUM(min IS NULL AND akhir > 0) AS tanpa_min, SUM(akhir = 0 AND terakhir IS NULL) AS tanpa_gerak, SUM(akhir > 0 AND n_keluar = 0) AS diam FROM stok GROUP BY status, kelas')) {
      status[r.status] = (status[r.status] ?? 0) + r.n;
      total += r.n; tanpaMin += r.tanpa_min; diam += r.diam;
      if (r.status === 'habis') tanpaGerak += r.tanpa_gerak;
      if (r.status === 'order' && r.kelas) perKelas[r.kelas] = r.n;
    }
    const kelas = Object.entries(perKelas).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 6);
    const bulan = db.q(`SELECT SUBSTR(tanggal, 1, 7) AS b, SUM(jenis = 'MASUK' AND awal = 0) AS masuk, SUM(jenis = 'KELUAR') AS keluar FROM transaksi WHERE batal = 0 GROUP BY b ORDER BY b DESC LIMIT 6`)
      .reverse().map(b => ({ ...b, nama: BULAN[Number(b.b.slice(5)) - 1] }) as Baris);
    const order = db.q("SELECT * FROM stok WHERE status = 'order' ORDER BY kritis DESC, akhir / min, min DESC LIMIT 8");
    const baru = db.q("SELECT t.*, b.nama, b.satuan FROM transaksi t JOIN barang b ON b.id = t.barang_id WHERE t.jenis = 'KELUAR' AND t.batal = 0 ORDER BY t.tanggal DESC, t.id DESC LIMIT 8");
    const nBeda = beda(db).filter(r => r.excel !== r.hitung).length, kini = bulan.at(-1) ?? { b: '2000-01', nama: '-', masuk: 0, keluar: 0 }, akhir = sampai(db);
    const persen = total || 1, maks = Math.max(1, ...bulan.flatMap(b => [b.masuk, b.keluar])), warna = { aman: '#16a34a', order: '#f59e0b', habis: '#dc2626', minus: '#475569' };
    let o = 0;
    return html`${kepala('grafik', 'Dashboard Gudang', 'Ringkasan stok dan transaksi sparepart')}
<section class="kpi">${[['biru', 'kotak', 'Total Item', total, ''], ['hijau', 'ok', 'Stok Aman', status.aman ?? 0, 'aman'], ['oranye', 'jam', 'Perlu Order', status.order ?? 0, 'order'], ['merah', 'cek', 'Habis', status.habis ?? 0, 'habis']].map(([w, n, judul, nilai, s]) =>
  html`<a class="${w}" href="/stok${s && `?status=${s}`}"><span>${ikon(n as string)}</span><div>${judul}<strong>${angka(nilai)}</strong>${s && html`<em>${angka((nilai as number) / persen * 100, 1)}%</em>`}</div></a>`)}</section>
<section class="angka warna"><a href="/bppb?dari=${kini.b}-01"><small>Barang keluar ${kini.nama}</small><strong>${angka(kini.keluar)}</strong>transaksi s.d. ${tanggal(akhir)}</a>
<a href="/masuk?dari=${kini.b}-01"><small>Barang masuk ${kini.nama}</small><strong>${angka(kini.masuk)}</strong>transaksi s.d. ${tanggal(akhir)}</a>
<div><small>Belum keluar sejak ${bulan[0]?.nama ?? '-'}</small><strong>${angka(diam)}</strong>item masih ada stok</div>
<a href="/cek"><small>Perlu dicek</small><strong class="m">${angka(nBeda + (status.minus ?? 0))}</strong>${angka(nBeda)} beda dengan Excel, ${status.minus ?? 0} minus</a></section>
<section class="grid tiga"><div class="kartu"><h2>Transaksi per bulan</h2><p class="legenda"><i style="background:#2563c9"></i>Masuk <i style="background:#e8710a"></i>Keluar</p>
<div class="batang">${bulan.map(b => html`<div title="${b.nama}: ${angka(b.masuk)} masuk, ${angka(b.keluar)} keluar"><div class="pasang"><i style="height:${b.masuk / maks * 100}%;background:#2563c9"><span>${angka(b.masuk)}</span></i><i style="height:${b.keluar / maks * 100}%;background:#e8710a"><span>${angka(b.keluar)}</span></i></div>${b.nama}</div>`)}</div>
<p class="ket">Stok opname awal tidak dihitung sebagai barang masuk. ${akhir && `${kini.nama} baru sampai tanggal ${Number(akhir.slice(8))}.`}</p></div>
<div class="kartu"><h2>Status stok</h2><div class="donat"><svg viewBox="0 0 120 120" role="img" aria-label="Status stok seluruh item">${Object.entries(warna).map(([s, w]) => {
      const v = (status[s] ?? 0) / persen * 100, mulai = o;
      o += v;
      return v > 0 && html`<circle r="46" cx="60" cy="60" pathLength="100" stroke="${w}" stroke-dasharray="${Math.max(v - 0.6, 0.3)} 100" stroke-dashoffset="${-mulai}"><title>${STATUS[s]}: ${angka(status[s])}</title></circle>`;
    })}<text x="60" y="62">${angka(total)}</text><text x="60" y="76" class="k">item</text></svg>
<ul>${Object.entries(STATUS).map(([s, l]) => html`<li><a href="/stok?status=${s}"><i class="t ${s}"></i>${l}</a><b>${angka(status[s] ?? 0)}</b></li>`)}</ul></div>
<p class="ket">${angka(tanpaMin)} item berstok belum punya stok minimum, jadi selalu terbaca Aman. ${angka(tanpaGerak)} item Habis belum punya transaksi sama sekali.</p></div>
<div class="kartu"><h2>Perlu order per kelas</h2><div class="datar">${kelas.length ? kelas.map(([n, j]) => html`<a href="${tautan('/stok', { status: 'order', kelas: n })}"><span>${judulkan(n)}</span><i><b style="width:${j / kelas[0][1] * 100}%"></b></i>${j}</a>`) : html`<p>Tidak ada.</p>`}</div></div></section>
<section class="grid dua"><div class="kartu tabel"><h2>Di bawah stok minimum <a href="/stok?status=order">Lihat semua</a></h2>${tabel(html`<th>Barang</th><th class="k">Stok</th><th class="k">Min</th><th>Status</th>`,
      order.map(r => html`<tr><td>${keBarang(r.id, r.nama)}${r.kritis ? html` <span class="lencana minus">Kritis</span>` : ''}</td><td class="k">${angka(r.akhir)}</td><td class="k">${angka(r.min)}</td><td>${lencana(r.status)}</td></tr>`), 4, 'Tidak ada.')}</div>
<div class="kartu tabel"><h2>Barang keluar terbaru <a href="/bppb">Lihat semua</a></h2>${tabel(html`<th>Tanggal</th><th>Barang</th><th class="k">Qty</th><th>No dokumen</th>`,
      baru.map(r => html`<tr><td class="s">${tanggal(r.tanggal)}</td><td>${keBarang(r.barang_id, r.nama)}</td><td class="k">${angka(r.qty)} ${r.satuan}</td><td class="mono">${kosongkan(r.no_dok)}</td></tr>`), 4, 'Belum ada.')}</div></section>`;
  });
  return dasar(k, 'Dashboard', isi);
}

export function stok(k: Kini): Aman | Response {
  const [saring, isi] = cari(isian(k, 'q'), ['kode', 'nama', 'brand', 'part_no', 'lokasi']);
  let dari = `FROM stok WHERE 1${saring}`;
  const nilai: unknown[] = [...isi];
  for (const n of ['status', 'brand', 'kelas']) if (isian(k, n)) { dari += ` AND ${n} = ?`; nilai.push(isian(k, n)); }
  if (k.url.searchParams.get('unduh') === '1') {
    return unduh('Stok Sparepart', ['Kode', 'Nama', 'Brand', 'Part Number', 'Lokasi', 'Satuan', 'Awal', 'Masuk', 'Keluar', 'Stok Akhir', 'Min', 'Maks', 'Status'],
      k.db.q(`SELECT * ${dari} ORDER BY nama`, ...nilai).map(b => [b.kode, b.nama, b.brand, b.part_no, b.lokasi, b.satuan, b.awal, b.masuk, b.keluar, b.akhir, b.min, b.maks, STATUS[b.status]]));
  }
  const h = halaman(k, '*', dari, 'nama', nilai), semua = k.db.simpanan('jumlah', () => k.db.satu('SELECT COUNT(*) AS n FROM barang')!.n);
  return dasar(k, 'Stok Sparepart', html`${kepala('kotak', 'Stok Sparepart', `${angka(h.total)} dari ${angka(semua)} item · stok akhir = stok awal + masuk − keluar`,
    html`${bisaCatat(k.user) && html`<a class="tombol" href="/stok/baru">Tambah barang</a>`}<a class="tombol" href="${unduhan(k)}">Unduh Excel</a>`)}
<form class="saring" action="/stok" data-otomatis><input type="search" name="q" value="${isian(k, 'q')}" placeholder="Cari kode, nama, brand, lokasi" aria-label="Cari"><select name="status" aria-label="Status"><option value="">Semua status</option>${Object.entries(STATUS).map(([s, l]) => html`<option value="${s}"${isian(k, 'status') === s && html` selected`}>${l}</option>`)}</select>
${pilih('brand', 'Brand', k.db.pilihan('brand'), 'Semua brand', isian(k, 'brand'))}${pilih('kelas', 'Kelas', k.db.pilihan('kelas'), 'Semua kelas', isian(k, 'kelas'))}<button class="tombol">Cari</button></form>
<div class="kartu gulung">${tabel(html`<th>Kode</th><th>Nama sparepart / material</th><th>Brand</th><th>Lokasi</th><th>Sat.</th><th class="k">Awal</th><th class="k">Masuk</th><th class="k">Keluar</th><th class="k">Akhir</th><th class="k">Min</th><th>Status</th>`,
    h.rows.map(r => html`<tr><td class="mono">${kosongkan(r.kode)}</td><td>${keBarang(r.id, r.nama)}</td><td>${kosongkan(r.brand)}</td><td class="mono">${kosongkan(r.lokasi)}</td><td>${r.satuan}</td><td class="k">${angka(r.awal)}</td><td class="k">${angka(r.masuk)}</td><td class="k">${angka(r.keluar)}</td><td class="k"><b>${angka(r.akhir)}</b></td><td class="k">${r.min === null ? '-' : angka(r.min)}</td><td>${lencana(r.status)}</td></tr>`), 11, 'Tidak ada barang yang cocok.')}</div>${h.nav}`);
}

export function lihatBarang(k: Kini, id: number): Aman | null {
  const b = k.db.satu('SELECT * FROM stok WHERE id = ?', id);
  if (!b) return null;
  let saldo = 0;
  const rows = k.db.q('SELECT * FROM transaksi WHERE barang_id = ? AND batal = 0 ORDER BY tanggal, awal DESC, jenis DESC, id', id)
    .map(t => ({ ...t, saldo: (saldo = Math.round((saldo + (t.jenis === 'MASUK' ? t.qty : -t.qty)) * 1000) / 1000) }) as Baris).reverse();
  return dasar(k, b.nama, html`${kepala('kotak', b.nama, `Kode ${b.kode || '-'} · ${b.brand || 'tanpa brand'} · part number ${b.part_no || '-'}`,
    bisaCatat(k.user) && html`<a class="tombol utama" href="/bppb/baru?barang=${id}">Keluarkan</a><a class="tombol" href="/masuk?barang=${id}#form">Catat masuk</a>`)}
<section class="angka"><div><small>Stok akhir</small><strong${b.akhir < 0 && html` class="m"`}>${angka(b.akhir)}</strong>${b.satuan} ${lencana(b.status)}</div><div><small>Stok awal</small><strong>${angka(b.awal)}</strong>opname</div><div><small>Masuk</small><strong>${angka(b.masuk)}</strong>${b.satuan}</div><div><small>Keluar</small><strong>${angka(b.keluar)}</strong>${b.satuan}</div></section>
${bisaCatat(k.user)
    ? html`<form class="kartu isian baris" method="post" action="/stok/${id}">${teks('lokasi', 'Lokasi', lama(k, 'lokasi', b.lokasi), { maxlength: '200' })}${teks('min', 'Stok minimum', lama(k, 'min', angkaIsian(b.min)), { inputmode: 'decimal' })}${teks('maks', 'Stok maksimum', lama(k, 'maks', angkaIsian(b.maks)), { inputmode: 'decimal' })}<button class="tombol">Simpan</button></form>`
    : html`<p class="kartu">Lokasi: <b>${kosongkan(b.lokasi)}</b> · Stok minimum: <b>${b.min === null ? '-' : angka(b.min)}</b> · Stok maksimum: <b>${b.maks === null ? '-' : angka(b.maks)}</b></p>`}
<div class="kartu gulung"><h2>Kartu stok</h2>${tabel(html`<th>Tanggal</th><th>Jenis</th><th class="k">Qty</th><th class="k">Saldo</th><th>No dokumen</th><th>Unit</th><th>Penerima</th><th>Keterangan</th>`,
      rows.map(r => html`<tr><td class="s">${tanggal(r.tanggal)}</td><td>${r.awal ? 'Stok awal' : judulkan(r.jenis)}</td><td class="k">${r.jenis === 'MASUK' ? '+' : '−'}${angka(r.qty)}</td><td class="k"><b>${angka(r.saldo)}</b></td><td class="mono">${r.bppb_id ? html`<a href="/bppb/${r.bppb_id}">${r.no_dok}</a>` : r.no_dok || r.no_po || '-'}</td><td>${kosongkan(r.unit)}</td><td>${kosongkan(r.penerima)}</td><td>${r.keperluan || r.catatan || '-'}</td></tr>`), 8, 'Belum ada transaksi.')}</div>`);
}

export function barangBaru(k: Kini): Aman {
  const t = (n: string, l: string, a = {}) => teks(n, l, lama(k, n), a);
  return dasar(k, 'Tambah barang', html`${kepala('kotak', 'Tambah barang', 'Untuk barang yang belum ada di daftar stok')}
<form class="kartu isian" method="post" action="/stok/baru">${t('nama', 'Nama', { required: true, maxlength: '200' })}${t('kode', 'Kode')}${t('brand', 'Brand')}${t('part_no', 'Part number')}${t('satuan', 'Satuan', { required: true })}${t('lokasi', 'Lokasi')}${t('min', 'Stok minimum', { inputmode: 'decimal' })}${t('maks', 'Stok maksimum', { inputmode: 'decimal' })}<button class="tombol utama">Simpan</button></form>`);
}

/** Saran barang saat mengetik; kode yang persis sama tampil paling atas. */
export function saranBarang(k: Kini): Baris[] {
  const semua = k.db.simpanan('saran', () => k.db.q('SELECT id, kode, nama, part_no, satuan, lokasi, akhir FROM stok ORDER BY nama').map(b => ({ b, teks: `${b.kode}\n${b.nama}\n${b.part_no}`.toLowerCase() })));
  const q = isian(k, 'q'), kata = q.toLowerCase().split(/\s+/).filter(Boolean);
  const cocok = semua.filter(x => kata.every(w => x.teks.includes(w))).map(x => x.b);
  return [...cocok.filter(b => b.kode === q), ...cocok.filter(b => b.kode !== q)].slice(0, 8).map(({ part_no, ...b }) => b);
}

function daftar(k: Kini, jenis: string, nama: string) {
  const [saring, isi] = cari(isian(k, 'q'), ['b.nama', 'b.kode', 't.no_dok', 't.no_po', 't.unit', 't.penerima', 't.storeman', 't.keperluan']);
  let dari = `FROM transaksi t JOIN barang b ON b.id = t.barang_id WHERE t.jenis = '${jenis}' AND t.batal = 0${saring}`;
  const nilai: unknown[] = [...isi];
  for (const [n, op] of [['dari', '>='], ['sampai', '<=']]) if (/^\d{4}-\d\d-\d\d$/.test(isian(k, n))) { dari += ` AND t.tanggal ${op} ?`; nilai.push(isian(k, n)); }
  const urut = 't.tanggal DESC, t.id DESC';
  if (k.url.searchParams.get('unduh') === '1') {
    return unduh(nama, ['Tanggal', 'No Dokumen', 'No PO', 'Kode', 'Nama Barang', 'Qty', 'Satuan', 'Unit', 'Penerima', 'Devisi', 'Storeman', 'Keperluan', 'Catatan'],
      k.db.q(`SELECT t.*, b.kode, b.nama, b.satuan ${dari} ORDER BY ${urut}`, ...nilai).map(t => [t.tanggal, t.no_dok, t.no_po, t.kode, t.nama, t.qty, t.satuan, t.unit, t.penerima, t.devisi, t.storeman, t.keperluan, t.catatan]));
  }
  return halaman(k, 't.*, b.nama, b.kode, b.satuan', dari, urut, nilai);
}
const saringTanggal = (k: Kini, ke: string, petunjuk: string) => html`<form class="saring" action="${ke}"><input type="search" name="q" value="${isian(k, 'q')}" placeholder="${petunjuk}" aria-label="Cari"><label>Dari<input type="date" name="dari" value="${isian(k, 'dari')}"></label><label>Sampai<input type="date" name="sampai" value="${isian(k, 'sampai')}"></label><button class="tombol">Cari</button></form>`;
const cariBarang = (k: Kini, id: string) => (/^\d{1,15}$/.test(id) ? k.db.satu('SELECT id, nama FROM barang WHERE id = ?', Number(id)) as { id: number; nama: string } | undefined : undefined);

export function masuk(k: Kini): Aman | Response {
  const h = daftar(k, 'MASUK', 'Barang Masuk');
  if (h instanceof Response) return h;
  const t = (n: string, l: string, a = {}, bawaan = '') => teks(n, l, lama(k, n, bawaan), a);
  return dasar(k, 'Barang Masuk', html`${kepala('masuk', 'Barang Masuk', `${angka(h.total)} transaksi, termasuk stok opname awal`, html`<a class="tombol" href="${unduhan({ ...k, url: new URL('/masuk' + k.url.search, k.url) })}">Unduh Excel</a>`)}
${bisaCatat(k.user) && html`<form class="kartu isian" id="form" method="post" action="/masuk"><h2>Catat barang masuk</h2><input type="hidden" name="kunci" value="${lama(k, 'kunci', crypto.randomUUID())}">
<label class="lebar">Barang${barangInput(cariBarang(k, lama(k, 'barang_id', isian(k, 'barang'))))}</label>${t('qty', 'Jumlah', { inputmode: 'decimal', required: true })}${t('tanggal', 'Tanggal', { type: 'date', required: true, max: hariIni() }, hariIni())}${t('no_dok', 'Nomor GR')}${t('no_po', 'Nomor PO')}${t('storeman', 'Storeman', { list: 'l-storeman', required: true })}${t('catatan', 'Catatan')}<button class="tombol utama">Simpan</button></form>${saran('storeman', k.db.pilihan('storeman'))}`}
${saringTanggal(k, '/masuk', 'Cari barang, GR, PO')}
<div class="kartu gulung">${tabel(html`<th>Tanggal</th><th>Barang</th><th class="k">Qty</th><th>No GR</th><th>No PO</th><th>Catatan</th><th><span class="sr">Tindakan</span></th>`,
    h.rows.map(r => html`<tr><td class="s">${tanggal(r.tanggal)}</td><td>${keBarang(r.barang_id, r.nama)}</td><td class="k">${angka(r.qty)} ${r.satuan}</td><td class="mono">${kosongkan(r.no_dok)}</td><td class="mono">${kosongkan(r.no_po)}</td><td>${kosongkan(r.catatan)}</td><td>${r.sumber === 'app' && bisaCatat(k.user) && html`<form method="post" action="/masuk/${r.id}/batal" data-tanya="Batalkan barang masuk ini?"><button class="tombol kecil">Batalkan</button></form>`}</td></tr>`), 7)}</div>${h.nav}`);
}

export function registerBppb(k: Kini): Aman | Response {
  const h = daftar(k, 'KELUAR', 'Register BPPB');
  if (h instanceof Response) return h;
  return dasar(k, 'Register BPPB', html`${kepala('berkas', 'Register BPPB', `${angka(h.total)} barang keluar`, html`${bisaCatat(k.user) && html`<a class="tombol utama" href="/bppb/baru">Buat BPPB</a>`}<a class="tombol" href="${unduhan(k)}">Unduh Excel</a>`)}
${saringTanggal(k, '/bppb', 'Cari barang, nomor, unit, penerima')}
<div class="kartu gulung">${tabel(html`<th>Tanggal</th><th>No BPPB / GI</th><th>Barang</th><th class="k">Qty</th><th>Unit</th><th>Penerima</th><th>Storeman</th><th>Keperluan</th>`,
    h.rows.map(r => html`<tr><td class="s">${tanggal(r.tanggal)}</td><td class="mono">${r.bppb_id ? html`<a href="/bppb/${r.bppb_id}">${r.no_dok}</a>` : kosongkan(r.no_dok)}</td><td>${keBarang(r.barang_id, r.nama)}</td><td class="k">${angka(r.qty)} ${r.satuan}</td><td>${kosongkan(r.unit)}</td><td>${kosongkan(r.penerima)}</td><td>${kosongkan(r.storeman)}</td><td>${kosongkan(r.keperluan)}</td></tr>`), 8)}</div>${h.nav}`);
}

export function bppbBaru(k: Kini): Aman {
  const t = (n: string, l: string, a = {}, bawaan = '') => teks(n, l, lama(k, n, bawaan), a);
  const id = k.lama ? k.lama.getAll('barang_id[]').map(String) : [isian(k, 'barang')], qty = k.lama?.getAll('qty[]').map(String) ?? [];
  return dasar(k, 'Buat BPPB', html`${kepala('pena', 'Buat BPPB', 'Stok langsung berkurang saat disimpan')}
<form class="kartu isian" method="post" action="/bppb/baru"><input type="hidden" name="kunci" value="${lama(k, 'kunci', crypto.randomUUID())}">
${t('tanggal', 'Tanggal', { type: 'date', required: true, max: hariIni() }, hariIni())}${t('penerima', 'Penerima', { required: true })}${t('storeman', 'Storeman', { list: 'l-storeman', required: true })}${t('unit', 'Kode unit', { list: 'l-unit' })}${t('devisi', 'Devisi', { list: 'l-devisi' })}${t('keperluan', 'Keperluan', { required: true })}
<fieldset class="lebar"><legend>Barang</legend><div id="baris">${(id.length ? id : ['']).map((x, i) => html`<div class="item">${barangInput(cariBarang(k, x), 'barang_id[]')}<input name="qty[]" inputmode="decimal" placeholder="Jumlah" aria-label="Jumlah" value="${qty[i]}"><button type="button" class="tombol hapus">Hapus</button></div>`)}</div><button type="button" class="tombol" id="tambah">Tambah barang</button></fieldset>
<button class="tombol utama">Simpan dan lihat BPPB</button></form>${saran('storeman', k.db.pilihan('storeman'))}${saran('unit', k.db.pilihan('unit'))}${saran('devisi', k.db.pilihan('devisi'))}`);
}

export function cetakBppb(k: Kini, id: number): Aman | null {
  const h = k.db.satu('SELECT b.*, p.nama AS pencatat FROM bppb b LEFT JOIN pengguna p ON p.id = b.user_id WHERE b.id = ?', id);
  if (!h) return null;
  const rows = k.db.q('SELECT t.qty, b.nama, b.kode, b.satuan, b.lokasi FROM transaksi t JOIN barang b ON b.id = t.barang_id WHERE t.bppb_id = ? ORDER BY t.id', id);
  return dasar(k, h.nomor, html`<div class="aksi layar"><button class="tombol utama" id="cetak">Cetak</button><a class="tombol" href="/bppb">Kembali</a>${!h.batal && bisaCatat(k.user) && html`<form method="post" action="/bppb/${id}/batal" data-tanya="Batalkan BPPB ini? Stoknya akan dikembalikan."><button class="tombol">Batalkan</button></form>`}</div>
<article class="kertas"><header><div><img src="/aset/logo.png" width="720" height="163" alt="Merauke Sugar Group"><b>GLOBAL PAPUA ABADI</b><br>Gudang Sparepart, ${k.env.WORKSHOP}</div><div><h1>BPPB</h1><span class="mono">${h.nomor}</span></div></header>${h.batal ? html`<p class="pesan salah">DIBATALKAN</p>` : ''}
<dl><dt>Tanggal</dt><dd>${tanggal(h.tanggal)}</dd><dt>Unit</dt><dd>${kosongkan(h.unit)}</dd><dt>Devisi</dt><dd>${kosongkan(h.devisi)}</dd><dt>Keperluan</dt><dd>${h.keperluan}</dd></dl>
<table><thead><tr><th>No</th><th>Kode</th><th>Nama barang</th><th>Lokasi</th><th class="k">Qty</th><th>Sat.</th></tr></thead><tbody>${rows.map((r, i) => html`<tr><td>${i + 1}</td><td class="mono">${kosongkan(r.kode)}</td><td>${r.nama}</td><td>${kosongkan(r.lokasi)}</td><td class="k">${angka(r.qty)}</td><td>${r.satuan}</td></tr>`)}</tbody></table>
<div class="ttd"><div>Penerima<span>${h.penerima}</span></div><div>Storeman<span>${h.storeman}</span></div><div>Disetujui<span></span></div></div></article>
<p class="ket layar">Dicatat oleh ${h.pencatat ?? 'akun yang sudah dihapus'}, ${tanggal(h.dibuat)} ${h.dibuat.slice(11, 16)}</p>`);
}

export function unit(k: Kini): Aman {
  const [saring, isi] = cari(isian(k, 'q'), ['unit']);
  const h = halaman(k, 'unit, COUNT(*) AS n, COUNT(DISTINCT barang_id) AS barang, MAX(tanggal) AS terakhir', `FROM transaksi WHERE jenis = 'KELUAR' AND batal = 0 AND unit <> ''${saring} GROUP BY unit`, 'n DESC, unit', isi);
  const tanpa = k.db.simpanan('tanpa-unit', () => k.db.satu("SELECT COUNT(*) AS n FROM transaksi WHERE jenis = 'KELUAR' AND batal = 0 AND unit = ''")!.n);
  return dasar(k, 'Pemakaian Unit', html`${kepala('truk', 'Pemakaian Unit', `${angka(h.total)} kode unit · ${angka(tanpa)} barang keluar tidak mencantumkan unit`)}
<form class="saring" action="/unit"><input type="search" name="q" value="${isian(k, 'q')}" placeholder="Cari kode unit" aria-label="Cari"><button class="tombol">Cari</button></form>
<div class="kartu gulung">${tabel(html`<th>Unit</th><th class="k">Barang keluar</th><th class="k">Jenis barang</th><th>Terakhir</th>`,
    h.rows.map(r => html`<tr><td><a href="${tautan('/bppb', { q: r.unit })}">${r.unit}</a></td><td class="k">${angka(r.n)}</td><td class="k">${angka(r.barang)}</td><td>${tanggal(r.terakhir)}</td></tr>`), 4)}</div>${h.nav}`);
}

const TEMUAN = { kembar: 'Kemungkinan tercatat dua kali', kode_ganda: 'Satu kode dipakai beberapa barang', nama_ganda: 'Nama tertulis lebih dari sekali di DB', tak_ada_db: 'Ada di transaksi, tidak ada di DB', dilewati: 'Baris yang tidak bisa dibaca' };

export function cek(k: Kini): Aman | Response {
  if (k.url.searchParams.get('unduh') === '1') {
    return unduh('Beda Qty dan Transaksi', ['Baris di TRANSAKSI', 'Jenis', 'Tanggal', 'Nama Barang', 'Qty', 'Isi kolom Transaksi', 'Menurut Qty'],
      k.db.q(`SELECT t.baris, t.jenis, t.tanggal, b.nama, t.qty_asli, t.qty_excel, ${BERTANDA} AS s FROM transaksi t JOIN barang b ON b.id = t.barang_id WHERE t.sumber = 'excel' AND ROUND(t.qty_excel, 3) <> ${BERTANDA} ORDER BY t.baris`)
        .map(t => [t.baris, t.jenis, t.tanggal, t.nama, t.qty_asli, t.qty_excel, t.s]));
  }
  const isi = k.db.simpanan('cek', () => {
    const b = beda(k.db), ubah = b.filter(r => r.excel !== r.hitung), minus = k.db.q("SELECT * FROM stok WHERE status = 'minus' ORDER BY akhir");
    const temuan = Map.groupBy(k.db.q('SELECT t.*, b.nama FROM temuan t LEFT JOIN barang b ON b.id = t.barang_id ORDER BY t.uraian, b.nama'), t => t.jenis as string);
    return html`${kepala('cek', 'Cek Data', 'Hal di Excel yang perlu diperiksa orang gudang', html`<a class="tombol" href="/cek?unduh=1">Unduh baris bermasalah</a>`)}
<div class="kartu gulung"><h2>Kolom Transaksi tidak sama dengan Qty: ${angka(b.reduce((a, r) => a + r.baris, 0))} baris</h2>
<p>Di lembar TRANSAKSI, kolom "Transaksi" seharusnya sama dengan Qty (minus untuk OUT). Pada baris ini isinya berbeda. Stok di Excel dihitung dari kolom itu, jadi stok ${angka(ubah.length)} barang berbeda. Aplikasi ini menghitung dari <b>${k.env.DASAR_HITUNG === 'transaksi' ? 'Transaksi' : 'Qty'}</b>.</p>
${tabel(html`<th>Barang</th><th class="k">Baris</th><th class="k">Stok di Excel</th><th class="k">Dihitung dari Qty</th><th class="k">Selisih</th>`, ubah.slice(0, 100).map(r => html`<tr><td>${keBarang(r.id, r.nama)}</td><td class="k">${r.baris}</td><td class="k">${angka(r.excel)}</td><td class="k"><b>${angka(r.hitung)}</b></td><td class="k">${angka(r.hitung - r.excel)}</td></tr>`), 5, 'Tidak ada.')}
${ubah.length > 100 && html`<p>Menampilkan 100 selisih terbesar. Rincian per baris ada di berkas unduhan.</p>`}</div>
<div class="kartu gulung"><h2>Stok minus: ${minus.length} barang</h2>${tabel(html`<th>Barang</th><th class="k">Awal</th><th class="k">Masuk</th><th class="k">Keluar</th><th class="k">Akhir</th>`, minus.map(r => html`<tr><td>${keBarang(r.id, r.nama)}</td><td class="k">${angka(r.awal)}</td><td class="k">${angka(r.masuk)}</td><td class="k">${angka(r.keluar)}</td><td class="k"><b>${angka(r.akhir)}</b></td></tr>`), 5, 'Tidak ada.')}</div>
${Object.entries(TEMUAN).map(([j, judul]) => temuan.has(j) && html`<details class="kartu gulung"><summary>${judul}: ${angka(temuan.get(j)!.length)}</summary><table><tbody>${temuan.get(j)!.map(r => html`<tr><td>${r.nama ? keBarang(r.barang_id, r.nama) : '-'}</td><td>${r.uraian}</td></tr>`)}</tbody></table></details>`)}`;
  });
  return dasar(k, 'Cek Data', isi);
}

export function impor(k: Kini): Aman {
  const n = k.db.satu("SELECT COUNT(*) AS n FROM transaksi WHERE sumber = 'app' AND batal = 0")!.n;
  return dasar(k, 'Impor Excel', html`${kepala('unggah', 'Impor Excel', 'Mengganti data dengan isi lembar DB dan TRANSAKSI')}
<form class="kartu isian" id="impor" data-dasar="${k.env.DASAR_HITUNG}"><label class="lebar">Berkas .xlsx<input type="file" name="berkas" accept=".xlsx" required></label>
${n > 0 && html`<fieldset class="lebar"><legend>${angka(n)} transaksi dicatat di aplikasi ini</legend><label class="radio"><input type="radio" name="catatan_app" value="simpan" checked>Belum ada di Excel, pertahankan</label><label class="radio"><input type="radio" name="catatan_app" value="hapus">Sudah disalin ke Excel, hapus dari aplikasi agar tidak terhitung dua kali</label></fieldset>`}
<button class="tombol utama">Muat</button><p class="lebar ket" id="kabar" role="status">Excel dibaca di komputer Anda, lalu isinya dikirim. Perlu beberapa detik.</p></form>`);
}

export function akun(k: Kini): Aman {
  const t = (n: string, l: string, a: string) => teks(n, l, '', { type: 'password', required: true, autocomplete: a, ...(a === 'new-password' ? { minlength: '8' } : {}) });
  return dasar(k, 'Akun', html`${kepala('orang', k.user.nama, k.user.email)}<form class="kartu isian" method="post" action="/akun"><h2>Ganti kata sandi</h2>${t('lama', 'Kata sandi lama', 'current-password')}${t('password', 'Kata sandi baru', 'new-password')}${t('ulang', 'Ulangi kata sandi baru', 'new-password')}<button class="tombol utama">Ganti</button></form>`);
}

export function pengguna(k: Kini): Aman {
  const rows = k.db.q('SELECT id, nama, email, peran FROM pengguna ORDER BY nama');
  return dasar(k, 'Pengguna', html`${kepala('orang', 'Pengguna', `${rows.length} akun`)}
<form class="kartu isian" method="post" action="/pengguna"><h2>Tambah pengguna</h2>${teks('nama', 'Nama', lama(k, 'nama'), { required: true })}${teks('email', 'Email', lama(k, 'email'), { type: 'email', required: true, autocomplete: 'off' })}${teks('password', 'Kata sandi awal', '', { type: 'password', required: true, minlength: '8', autocomplete: 'new-password' })}
<label class="lebar">Peran<select name="peran">${Object.entries(PERAN).map(([p, l]) => html`<option value="${p}"${lama(k, 'peran') === p && html` selected`}>${l}</option>`)}</select></label><button class="tombol utama">Tambah</button></form>
<div class="kartu gulung pengguna">${tabel(html`<th>Nama</th><th>Email</th><th>Peran dan kata sandi</th><th><span class="sr">Tindakan</span></th>`, rows.map(u => html`<tr><td>${u.nama}</td><td>${u.email}</td>
<td><form method="post" action="/pengguna/${u.id}"><select name="peran" aria-label="Peran ${u.nama}">${Object.keys(PERAN).map(p => html`<option${u.peran === p && html` selected`}>${p}</option>`)}</select><input type="password" name="password" minlength="8" placeholder="Kata sandi baru" aria-label="Kata sandi baru ${u.nama}" autocomplete="new-password"><button class="tombol">Simpan</button></form></td>
<td>${u.id !== k.user.id && html`<form method="post" action="/pengguna/${u.id}/hapus" data-tanya="Hapus akun ${u.nama}?"><button class="tombol">Hapus</button></form>`}</td></tr>`), 4)}</div>`);
}

export const formMasuk = (salah: string, email: string) => tamu('Masuk', html`<h1>Masuk ke Gudang</h1><form method="post" action="/login">${teks('email', 'Email', email, { type: 'email', required: true, autofocus: true, autocomplete: 'username' })}${teks('password', 'Kata sandi', '', { type: 'password', required: true, autocomplete: 'current-password' })}<button class="tombol utama">Masuk</button></form>
<p class="ket">Belum punya akun atau lupa kata sandi? Hubungi admin gudang.</p>`, { ok: '', salah });

export const formPasang = (siap: boolean, salah: string, f: FormData | null) => {
  const v = (n: string) => String(f?.get(n) ?? '');
  return tamu('Buat akun admin', siap
    ? html`<h1>Buat akun admin</h1><p class="ket">Akun pertama. Setelah masuk, akun orang lain ditambahkan lewat menu Pengguna.</p><form method="post" action="/pasang">${teks('kode', 'Kode pemasangan (KODE_PASANG)', '', { type: 'password', required: true, autofocus: true, autocomplete: 'off' })}${teks('nama', 'Nama', v('nama'), { required: true })}${teks('email', 'Email', v('email'), { type: 'email', required: true, autocomplete: 'username' })}${teks('password', 'Kata sandi, minimal 8 huruf', '', { type: 'password', required: true, minlength: '8', autocomplete: 'new-password' })}<button class="tombol utama">Buat akun dan masuk</button></form>`
    : html`<h1>Belum siap dipakai</h1><p>Aplikasi sudah terpasang, tetapi kode pemasangan belum diisi.</p><p>Di dashboard Cloudflare, buka Worker ini, lalu <b>Settings → Variables and Secrets → Add</b>. Pilih jenis <b>Secret</b>, isi nama <b>KODE_PASANG</b> dan sebuah kode rahasia yang panjang, simpan, lalu muat ulang halaman ini.</p>`, { ok: '', salah });
};
