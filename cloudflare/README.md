# Gudang GPA di Cloudflare

Versi aplikasi gudang yang berjalan sepenuhnya di Cloudflare Workers. Halaman, peran, dan aturan stoknya sama dengan versi Laravel di folder utama. Data tersimpan di satu Durable Object berdatabase SQLite.

## Memasang

1. Hubungkan repo ini ke Workers (**Workers & Pages → Create → Import a repository**). Deploy command: `npx wrangler deploy`. Build command dan root directory dibiarkan bawaan.
2. Setelah deploy berhasil, buka Worker-nya: **Settings → Variables and Secrets → Add**, jenis **Secret**, nama `KODE_PASANG`, isi dengan kode rahasia yang panjang.
3. Buka alamat Worker. Buat akun admin dengan kode tadi, lalu muat Excel di menu **Impor Excel**.

Setiap push ke `main` memasang versi baru. Data dan secret tidak ikut berubah. **Jangan menghapus Worker ini, karena datanya ikut terhapus.**

## Yang perlu diketahui

- Excel dibaca di browser admin, lalu isinya dikirim ke server.
- Impor ulang mengganti transaksi asal Excel. Transaksi yang dicatat di aplikasi dipertahankan, kecuali dipilih untuk dihapus. Jangan mencatat transaksi yang sama di Excel dan di aplikasi.
- Paket gratis Cloudflare dibatasi 5 juta baris dibaca dan 100 ribu baris ditulis per hari. Satu kali impor menulis sekitar 68 ribu baris, jadi cukup sekali impor per hari. Membuka satu halaman membaca sekitar 5 sampai 75 ribu baris.
- Unduh Excel dari halaman Stok, Barang Masuk, dan Register BPPB secara berkala sebagai cadangan sendiri.
- `WORKSHOP` dan `DASAR_HITUNG` diatur di `wrangler.jsonc`.

## Mengembangkan

Perlu Node 22. Jalankan `npm install`, buat berkas `.dev.vars` berisi `KODE_PASANG=coba`, lalu `npm run dev`. Pemeriksaan: `npm run cek` dan `npm test`.

- `src/data.ts`: database dan semua aturan stok.
- `src/akun.ts`: login, sesi, dan pengguna.
- `src/halaman.ts`, `src/html.ts`: halaman.
- `public/aset/excel.js`: pembaca Excel.
