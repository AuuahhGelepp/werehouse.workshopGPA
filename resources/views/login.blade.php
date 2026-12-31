@extends('tamu')
@section('judul', 'Masuk')
@section('isi')
<h1>Masuk ke Gudang</h1>
<form method="post" action="{{ route('login') }}">@csrf
<x-teks nama="email" label="Email" type="email" required autofocus autocomplete="username"/>
<x-teks nama="password" label="Kata sandi" type="password" required autocomplete="current-password"/>
<button class="tombol utama">Masuk</button></form>
<p class="ket">Belum punya akun atau lupa kata sandi? Hubungi admin gudang.</p>
@endsection
