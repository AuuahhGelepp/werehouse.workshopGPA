<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>@yield('judul', 'Gudang') - Gudang GPA</title>
<link rel="icon" href="data:,"><link rel="stylesheet" href="{{ asset('aset/gaya.css') }}">
<script src="{{ asset('aset/gudang.js') }}" defer></script>
</head>
<body data-cari="{{ route('saran', absolute: false) }}">
<aside>
  <x-logo/>
  <nav aria-label="Menu utama">
    <h2>Gudang</h2>
    <x-menu ke="dashboard" ikon="grafik">Dashboard Gudang</x-menu>
    <x-menu ke="bppb" ikon="berkas" juga="bppb.show">Register BPPB</x-menu>
    @if (auth()->user()->bisaMencatat())<x-menu ke="bppb.baru" ikon="pena">Buat BPPB</x-menu>@endif
    <x-menu ke="stok" ikon="kotak" :juga="['stok.*']">Stok Sparepart</x-menu>
    <x-menu ke="masuk" ikon="masuk">Barang Masuk</x-menu>
    <h2>Data</h2>
    <x-menu ke="unit" ikon="truk">Pemakaian Unit</x-menu>
    <x-menu ke="cek" ikon="cek">Cek Data</x-menu>
    @if (auth()->user()->admin())<x-menu ke="impor" ikon="unggah">Impor Excel</x-menu><x-menu ke="pengguna" ikon="orang">Pengguna</x-menu>@endif
  </nav>
  <div class="akun"><div><a href="{{ route('akun') }}">{{ auth()->user()->email }}</a><br>peran: {{ auth()->user()->peran }}</div><form method="post" action="{{ route('logout') }}">@csrf<button class="tombol">Keluar</button></form></div>
</aside>
<main>
  @unless (auth()->user()->bisaMencatat())<p class="pesan info">Akun Anda hanya bisa melihat data. Minta admin mengubah peran menjadi editor.</p>@endunless
  <x-pesan/>
  @yield('isi')
  @if ($terakhirImpor)<footer><span>Workshop: <b>{{ config('gudang.workshop') }}</b></span><span>Data sampai: <b>{{ tanggal($dataSampai) }}</b></span><span>Excel dimuat: <b>{{ tanggal($terakhirImpor->waktu) }} {{ substr($terakhirImpor->waktu, 11, 5) }}</b></span></footer>@endif
</main>
</body></html>
