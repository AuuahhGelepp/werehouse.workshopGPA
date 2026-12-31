@extends('dasar')
@section('judul', 'Buat BPPB')
@section('isi')
<x-kepala ikon="pena" judul="Buat BPPB" ket="Stok langsung berkurang saat disimpan"/>
<form class="kartu isian" method="post" action="{{ route('bppb.baru') }}">@csrf<input type="hidden" name="kunci" value="{{ old('kunci', (string) Str::uuid()) }}">
<x-teks nama="tanggal" label="Tanggal" type="date" :nilai="today()->toDateString()" required :max="today()->toDateString()"/><x-teks nama="penerima" label="Penerima" required/><x-teks nama="storeman" label="Storeman" list="l-storeman" required/>
<x-teks nama="unit" label="Kode unit" list="l-unit"/><x-teks nama="devisi" label="Devisi" list="l-devisi"/><x-teks nama="keperluan" label="Keperluan" required/>
<fieldset class="lebar"><legend>Barang</legend><div id="baris">@foreach ($baris as [$b, $q])<div class="item"><x-barang-input :b="$b" nama="barang_id[]"/><input name="qty[]" inputmode="decimal" placeholder="Jumlah" aria-label="Jumlah" value="{{ $q }}"><button type="button" class="tombol hapus">Hapus</button></div>@endforeach</div><button type="button" class="tombol" id="tambah">Tambah barang</button></fieldset>
<button class="tombol utama">Simpan dan lihat BPPB</button></form>
<x-saran id="storeman" :isi="$storeman"/><x-saran id="unit" :isi="$unit"/><x-saran id="devisi" :isi="$devisi"/>
@endsection
