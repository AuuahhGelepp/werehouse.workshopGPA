<?php

return [
    'required' => ':Attribute wajib diisi.', 'string' => ':Attribute harus berupa teks.', 'array' => ':Attribute tidak valid.', 'integer' => 'Pilih :attribute dari daftar yang muncul saat mengetik.',
    'max' => ['string' => ':Attribute paling banyak :max huruf.', 'array' => 'Paling banyak :max barang.'], 'min' => ['string' => ':Attribute minimal :min huruf.'],
    'date_format' => ':Attribute tidak valid.', 'before_or_equal' => ':Attribute tidak boleh setelah hari ini.', 'after' => ':Attribute terlalu lama.', 'uuid' => 'Muat ulang halaman lalu coba lagi.',
    'email' => 'Format email tidak benar.', 'unique' => ':Attribute sudah dipakai.', 'in' => ':Attribute tidak valid.', 'confirmed' => 'Ulangan kata sandi tidak sama.',
    'attributes' => ['name' => 'nama', 'password' => 'kata sandi', 'lama' => 'kata sandi lama', 'barang_id' => 'barang', 'qty' => 'jumlah', 'part_no' => 'part number', 'no_dok' => 'nomor GR', 'no_po' => 'nomor PO',
        'barang_id.*' => 'barang', 'qty.*' => 'jumlah', 'min' => 'stok minimum', 'maks' => 'stok maksimum', 'peran' => 'peran'],
];
