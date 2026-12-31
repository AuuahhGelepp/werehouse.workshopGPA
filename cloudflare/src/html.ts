import { STATUS } from './bantuan';

/** HTML yang sudah aman; selain ini semua nilai di dalam html`` diamankan otomatis. */
export class Aman {
  constructor(readonly s: string) {}
}
const TANDA: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const isi = (v: unknown): string =>
  v instanceof Aman ? v.s : Array.isArray(v) ? v.map(isi).join('') : v === null || v === undefined || v === false || v === true ? '' : String(v).replace(/[&<>"']/g, c => TANDA[c]);

export const html = (t: TemplateStringsArray, ...v: unknown[]) => new Aman(t.reduce((a, s, i) => a + isi(v[i - 1]) + s));

const GAMBAR: Record<string, string> = {
  grafik: 'M5 20v-8M12 20V4M19 20v-5', kotak: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', masuk: 'M12 4v11M7 10l5 5 5-5M4 20h16',
  berkas: 'M7 4h10v17H7zM10 2h4v4h-4zM10 11h4M10 15h4', pena: 'M4 20l1-4L16 5l3 3L8 19zM14 20h6', unggah: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  truk: 'M2 6h12v10H2zM14 10h4l4 3v3h-8zM6 19a2 2 0 100-4 2 2 0 000 4M18 19a2 2 0 100-4 2 2 0 000 4', cek: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 8v5M12 16v.5',
  ok: 'M12 3a9 9 0 100 18 9 9 0 000-18M8 12l3 3 5-6', jam: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 7v5l3 2', orang: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c0-5 4-7 8-7s8 2 8 7',
};

export const ikon = (n: string) => html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${GAMBAR[n]}"/></svg>`;
export const kepala = (i: string, judul: string, ket: string, aksi: unknown = '') =>
  html`<div class="kepala"><span class="kotak-ikon">${ikon(i)}</span><div><h1>${judul}</h1><p>${ket}</p></div><div class="aksi">${aksi}</div></div>`;
export const lencana = (s: string) => html`<span class="lencana ${s}">${STATUS[s]}</span>`;
export const logo = html`<div class="logo"><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3C9 3 4 9 4 15c0 2 .6 3.600 1.500 5C7 14 11 10 16 8c-4 3-7 7-8.500 12.500C15 22 21 16 21 3z"/></svg>GPA</b><small>Global Papua Abadi</small></div>`;
export const saran = (id: string, v: string[]) => html`<datalist id="l-${id}">${v.map(x => html`<option value="${x}">`)}</datalist>`;
export const pilih = (nama: string, label: string, v: string[], semua: string, kini: string) =>
  html`<select name="${nama}" aria-label="${label}"><option value="">${semua}</option>${v.map(x => html`<option${x === kini && html` selected`}>${x}</option>`)}</select>`;

/** Kotak isian. Atribut bernilai true ditulis tanpa nilai. */
export const teks = (nama: string, label: string, nilai: string, atribut: Record<string, string | boolean> = {}) =>
  html`<label>${label}<input name="${nama}"${atribut.type !== 'password' && html` value="${nilai}"`}${Object.entries(atribut).map(([k, v]) => (v === true ? html` ${k}` : v !== false && html` ${k}="${v}"`))}></label>`;
export const barangInput = (b: { id: unknown; nama: unknown } | undefined, nama = 'barang_id') =>
  html`<div class="cari-barang"><input type="hidden" name="${nama}" value="${b?.id}"><input type="text" value="${b?.nama}" placeholder="Ketik nama, kode, atau part number" autocomplete="off" aria-label="Barang"><ul hidden></ul></div>`;
