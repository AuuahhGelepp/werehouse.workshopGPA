@extends('dasar')
@section('judul', 'Tambah barang')
@section('isi')
<x-kepala ikon="kotak" judul="Tambah barang" ket="Untuk barang yang belum ada di daftar stok"/>
<form class="kartu isian" method="post">@csrf
<x-teks nama="nama" label="Nama" required/><x-teks nama="kode" label="Kode"/><x-teks nama="brand" label="Brand"/><x-teks nama="part_no" label="Part number"/><x-teks nama="satuan" label="Satuan" required/><x-teks nama="lokasi" label="Lokasi"/><x-teks nama="min" label="Stok minimum" inputmode="decimal"/><x-teks nama="maks" label="Stok maksimum" inputmode="decimal"/>
<button class="tombol utama">Simpan</button></form>
@endsection
