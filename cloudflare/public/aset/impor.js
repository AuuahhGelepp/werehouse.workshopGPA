// Halaman Impor: Excel dibaca di sini, lalu isinya dikirim ke server dalam satu kiriman.
const f = document.getElementById('impor');
f?.addEventListener('submit', async e => {
  e.preventDefault();
  const kabar = document.getElementById('kabar'), tombol = f.querySelector('button'), berkas = f.berkas.files[0], hapus = f.querySelector('[name=catatan_app]:checked')?.value === 'hapus';
  if (hapus && !confirm('Semua barang masuk dan BPPB yang dicatat di aplikasi akan dihapus. Lanjutkan?')) return;
  tombol.disabled = true;
  try {
    kabar.className = 'lebar pesan info';
    kabar.textContent = `Membaca ${berkas.name}...`;
    const { bacaExcel } = await import('./excel.js'), x = await bacaExcel(berkas, f.dataset.dasar);
    kabar.textContent = `Mengirim ${x.transaksi.length.toLocaleString('id-ID')} transaksi dan ${x.barang.length.toLocaleString('id-ID')} barang. Jangan tutup halaman ini...`;
    const r = await fetch('/impor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...x, berkas: berkas.name, hapusAplikasi: hapus }) });
    const j = await r.json().catch(() => ({ salah: `Server tidak bisa memuat data (kode ${r.status}). Data lama tidak berubah.` }));
    if (j.salah) throw new Error(j.salah);
    kabar.className = 'lebar pesan ok';
    kabar.textContent = `${j.transaksi.toLocaleString('id-ID')} transaksi dan ${j.barang.toLocaleString('id-ID')} barang dimuat. Membuka dashboard...`;
    setTimeout(() => { location.href = '/'; }, 1200);
  } catch (err) {
    kabar.className = 'lebar pesan salah';
    kabar.textContent = err.message;
    tombol.disabled = false;
  }
});
