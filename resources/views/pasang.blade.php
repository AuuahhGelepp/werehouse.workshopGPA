@extends('tamu')
@section('judul', 'Buat akun admin')
@section('isi')
<h1>Buat akun admin</h1>
<p class="ket">Akun pertama. Setelah masuk, akun orang lain ditambahkan lewat menu Pengguna.</p>
<form method="post" action="{{ route('pasang') }}">@csrf
<x-teks nama="name" label="Nama" required autofocus/>
<x-teks nama="email" label="Email" type="email" required autocomplete="username"/>
<x-teks nama="password" label="Kata sandi, minimal 8 huruf" type="password" required minlength="8" autocomplete="new-password"/>
<button class="tombol utama">Buat akun dan masuk</button></form>
@endsection
