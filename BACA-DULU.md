# Gudang GPA (Laravel)

Versi yang berjalan di Cloudflare ada di folder `cloudflare/`; lihat `cloudflare/README.md`. Panduan di bawah ini untuk versi Laravel.

## Menjalankan di Windows

1. Siapkan PHP 8.3 atau lebih baru. Dari https://windows.php.net/download/, unduh Zip di bagian **PHP 8.4, VS17 x64 Non Thread Safe**, lalu ekstrak isinya ke folder bernama `php` di samping `jalankan.bat` (sehingga ada `php\php.exe`). Bila PHP sudah terpasang di komputer, langkah ini dilewati.
2. Klik dua kali `jalankan.bat`. Pertama kali perlu sekitar setengah menit untuk membaca Excel.
3. Browser membuka http://127.0.0.1:8000. Buat akun admin, lalu tambahkan orang lain lewat menu **Pengguna**.

Bila muncul pesan `VCRUNTIME140.dll` tidak ada, pasang Visual C++ Redistributable 2015-2022 x64 dari Microsoft: https://aka.ms/vs/17/release/vc_redist.x64.exe

Setelah PHP ada, Composer, Node, dan internet tidak diperlukan. Biarkan jendela hitamnya terbuka selama aplikasi dipakai. Aplikasi hanya bisa dibuka di komputer itu.

Mac atau Linux: `php siapkan.php`, lalu `cd public && php -d memory_limit=512M -d upload_max_filesize=60M -d post_max_size=64M -S 127.0.0.1:8000 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`.

## Peran

| Peran | Boleh |
|---|---|
| viewer | melihat dan mengunduh |
| editor | juga mencatat barang masuk, membuat dan membatalkan BPPB, mengubah barang |
| admin | juga mengimpor Excel dan mengatur pengguna |

Admin lupa kata sandi: `php artisan gudang:admin email@anda`.

## Data

- Excel di folder `data/` dimuat saat pertama dijalankan (lembar **DB** dan **TRANSAKSI**). Berkas aslinya tidak diubah. Excel yang lebih baru dimuat lewat menu **Impor Excel**.
- Barang dicocokkan lewat **nama**, sama seperti rumus di Excel.
- Stok akhir = stok awal + masuk − keluar. Stok awal adalah baris bercatatan "Stock Opname untuk stock awal". Perlu order = stok di bawah MIN.
- Stok dihitung dari kolom **Qty**. Untuk memakai kolom Transaksi, ubah `GUDANG_DASAR_HITUNG=transaksi` di `.env`, lalu impor ulang Excel.
- Semua data ada di `database/database.sqlite`. Untuk mencadangkan, tutup aplikasi lalu salin berkas itu dan `.env`.

## Memasang di server

Perlu PHP 8.3 dan MySQL atau MariaDB. Arahkan domain ke folder `public`. Salin `.env.example` menjadi `.env`, lalu isi `APP_ENV=production`, `APP_URL`, `DB_...`, dan `SESSION_SECURE_COOKIE=true`. Jalankan `php artisan key:generate`, `php artisan migrate --force`, `php artisan gudang:impor`, dan `php artisan gudang:admin email@anda`.

Firebase Hosting sendiri tidak menjalankan PHP. Laravel perlu Cloud Run di belakangnya dan database MySQL terpisah. Di sana juga isi `SESSION_COOKIE=__session`, karena Firebase Hosting hanya meneruskan cookie bernama itu.

## Bagian kode

- `app/Gudang/`: pembaca Excel dan semua aturan stok.
- `app/Http/Controllers/`, `routes/web.php`, `resources/views/`: halaman.
- `tests/`: jalankan `composer install`, lalu `php artisan test`.

Belum ada Work Order, daftar aset, foto, dan katalog, karena datanya tidak ada di Excel ini.
