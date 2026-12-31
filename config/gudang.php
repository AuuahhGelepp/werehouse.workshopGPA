<?php

return [
    // Kolom lembar TRANSAKSI yang dipakai menghitung stok: "qty" atau "transaksi".
    // Di Excel sumber keduanya berbeda pada ratusan baris (lihat menu Cek Data). Setelah diganti, impor ulang Excel.
    'dasar_hitung' => env('GUDANG_DASAR_HITUNG', 'qty'),

    'workshop' => env('GUDANG_WORKSHOP', 'MTC Workshop'),

    'status' => ['aman' => 'Aman', 'order' => 'Perlu order', 'habis' => 'Habis', 'minus' => 'Minus'],
    'peran' => ['viewer' => 'Viewer: hanya melihat', 'editor' => 'Editor: mencatat barang', 'admin' => 'Admin: mencatat, impor Excel, dan mengatur pengguna'],
];
