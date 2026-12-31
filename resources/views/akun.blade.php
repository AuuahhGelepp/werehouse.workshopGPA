@extends('dasar')
@section('judul', 'Akun')
@section('isi')
<x-kepala ikon="orang" :judul="auth()->user()->name" :ket="auth()->user()->email"/>
<form class="kartu isian" method="post">@csrf<h2>Ganti kata sandi</h2>
<x-teks nama="lama" label="Kata sandi lama" type="password" required autocomplete="current-password"/>
<x-teks nama="password" label="Kata sandi baru" type="password" required minlength="8" autocomplete="new-password"/>
<x-teks nama="password_confirmation" label="Ulangi kata sandi baru" type="password" required autocomplete="new-password"/>
<button class="tombol utama">Ganti</button></form>
@endsection
