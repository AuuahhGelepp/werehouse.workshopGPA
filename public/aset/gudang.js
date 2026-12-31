// Pencarian barang saat mengetik. Pemindai barcode (kode lalu Enter) juga berfungsi.
function pasang(kotak) {
  const [id, teks] = kotak.querySelectorAll('input'), daftar = kotak.querySelector('ul');
  let urut = 0, tunda, hasil = [];
  const pilih = b => { id.value = b.id; teks.value = b.nama; daftar.hidden = true; };
  const cari = async () => {
    const ini = ++urut, q = teks.value.trim();
    if (!q) { daftar.hidden = true; return []; }
    const r = await fetch(document.body.dataset.cari + '?q=' + encodeURIComponent(q)).then(r => r.json()).catch(() => []);
    if (ini !== urut) return [];
    hasil = r;
    daftar.replaceChildren(...(r.length ? r.map(b => {
      const li = document.createElement('li'), t = document.createElement('button'), s = document.createElement('small');
      t.type = 'button'; t.textContent = b.nama;
      s.textContent = `${b.kode || 'tanpa kode'} · stok ${b.akhir.toLocaleString('id-ID')} ${b.satuan}${b.lokasi ? ' · ' + b.lokasi : ''}`;
      t.append(s); t.onclick = () => pilih(b); li.append(t); return li;
    }) : [Object.assign(document.createElement('li'), { textContent: 'Tidak ada yang cocok' })]));
    daftar.hidden = false;
    return r;
  };
  teks.addEventListener('input', () => { id.value = ''; clearTimeout(tunda); tunda = setTimeout(cari, 180); });
  teks.addEventListener('keydown', async e => {
    if (e.key === 'Escape') daftar.hidden = true;
    if (e.key !== 'Enter') return;
    e.preventDefault(); clearTimeout(tunda);
    const q = teks.value.trim(), r = await cari(), tepat = r.filter(b => b.kode === q);
    if (tepat.length === 1) pilih(tepat[0]); else if (r.length === 1) pilih(r[0]);
  });
  kotak.addEventListener('focusout', e => { if (!kotak.contains(e.relatedTarget)) setTimeout(() => { daftar.hidden = true; }, 150); });
}
document.querySelectorAll('.cari-barang').forEach(pasang);

const baris = document.getElementById('baris');
document.getElementById('tambah')?.addEventListener('click', () => {
  const b = baris.firstElementChild.cloneNode(true);
  b.querySelectorAll('input').forEach(i => { i.value = ''; });
  b.querySelector('ul').replaceChildren(); b.querySelector('ul').hidden = true;
  baris.append(b); pasang(b.querySelector('.cari-barang')); b.querySelector('input[type=text]').focus();
});
baris?.addEventListener('click', e => {
  if (!e.target.matches('.hapus')) return;
  if (baris.children.length > 1) e.target.closest('.item').remove();
  else e.target.closest('.item').querySelectorAll('input').forEach(i => { i.value = ''; });
});
document.getElementById('cetak')?.addEventListener('click', () => print());
document.querySelectorAll('form[data-tanya]').forEach(f => f.addEventListener('submit', e => { if (!confirm(f.dataset.tanya)) e.preventDefault(); }));
document.querySelectorAll('form[data-otomatis] select').forEach(s => s.addEventListener('change', () => s.form.requestSubmit()));
