@extends('dasar')
@section('judul', 'Impor Excel')
@section('isi')
<x-kepala ikon="unggah" judul="Impor Excel" ket="Mengganti data dengan isi lembar DB dan TRANSAKSI"/>
<form class="kartu isian" method="post" enctype="multipart/form-data">@csrf
<label class="lebar">Berkas .xlsx<input type="file" name="berkas" accept=".xlsx" required></label>
@if ($dariAplikasi)<fieldset class="lebar"><legend>{{ angka($dariAplikasi) }} transaksi dicatat di aplikasi ini</legend><label class="radio"><input type="radio" name="catatan_app" value="simpan" checked>Belum ada di Excel, pertahankan</label><label class="radio"><input type="radio" name="catatan_app" value="hapus">Sudah disalin ke Excel, hapus dari aplikasi agar tidak terhitung dua kali</label></fieldset>@endif
<button class="tombol utama">Muat</button><p class="lebar ket">Perlu beberapa detik.@if (DB::getDriverName() === 'sqlite') Data lama disalin dulu ke folder storage/app/cadangan.@endif</p></form>
@endsection
