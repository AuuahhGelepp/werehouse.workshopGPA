@extends('tamu')
@section('judul', $judul)
@section('isi')
<h1>{{ $judul }}</h1><p>{{ $isi ?? '' }}</p><p><a href="/">Kembali ke halaman awal</a></p>
@auth<form method="post" action="{{ route('logout') }}">@csrf<button class="tombol">Keluar</button></form>@endauth
@endsection
