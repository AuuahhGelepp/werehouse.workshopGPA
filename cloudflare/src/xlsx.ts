type Sel = string | number | null;

const TABEL = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) c = (c >>> 8) ^ TABEL[(c ^ x) & 255]; return ~c >>> 0; };
const aman = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Berkas .xlsx satu lembar. Teks yang diawali "=" tetap teks, tidak menjadi rumus. */
export function xlsx(nama: string, judul: string[], baris: Iterable<Sel[]>): Uint8Array {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', JENIS = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const potongan = [`${X}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetData>`];
  const tulis = (r: Sel[]) => potongan.push('<row>', ...r.map(v => (v === null ? '<c/>' : typeof v === 'number' ? `<c><v>${v}</v></c>` : `<c t="inlineStr"><is><t xml:space="preserve">${aman(v)}</t></is></c>`)), '</row>');
  tulis(judul);
  for (const r of baris) tulis(r);
  potongan.push('</sheetData></worksheet>');

  const isi: [string, string][] = [
    ['[Content_Types].xml', `${X}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${JENIS}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${JENIS}worksheet+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets><sheet name="${aman(nama.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', potongan.join('')],
  ];

  // Zip tanpa pemadatan.
  const kode = new TextEncoder(), bagian: Uint8Array[] = [], pusat: Uint8Array[] = [];
  let letak = 0;
  for (const [n, s] of isi) {
    const nb = kode.encode(n), data = kode.encode(s), c = crc(data);
    const kepala = (pusatkah: boolean) => {
      const d = new DataView(new ArrayBuffer(pusatkah ? 46 : 30)), g = pusatkah ? 2 : 0;
      d.setUint32(0, pusatkah ? 0x02014b50 : 0x04034b50, true);
      if (pusatkah) d.setUint16(4, 20, true);
      d.setUint16(4 + g, 20, true); d.setUint16(6 + g, 0x0800, true); d.setUint16(12 + g, 0x21, true);
      d.setUint32(14 + g, c, true); d.setUint32(18 + g, data.length, true); d.setUint32(22 + g, data.length, true); d.setUint16(26 + g, nb.length, true);
      if (pusatkah) d.setUint32(42, letak, true);
      return new Uint8Array(d.buffer);
    };
    pusat.push(kepala(true), nb);
    bagian.push(kepala(false), nb, data);
    letak += 30 + nb.length + data.length;
  }
  const ukuran = pusat.reduce((a, b) => a + b.length, 0), akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true); akhir.setUint16(8, isi.length, true); akhir.setUint16(10, isi.length, true); akhir.setUint32(12, ukuran, true); akhir.setUint32(16, letak, true);
  const hasil = new Uint8Array(letak + ukuran + 22);
  let p = 0;
  for (const b of [...bagian, ...pusat, new Uint8Array(akhir.buffer)]) { hasil.set(b, p); p += b.length; }
  return hasil;
}
