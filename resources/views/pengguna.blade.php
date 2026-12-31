@extends('dasar')
@section('judul', 'Pengguna')
@section('isi')
<x-kepala ikon="orang" judul="Pengguna" :ket="$rows->count().' akun'"/>
<form class="kartu isian" method="post" action="{{ route('pengguna') }}">@csrf<h2>Tambah pengguna</h2>
<x-teks nama="name" label="Nama" required/><x-teks nama="email" label="Email" type="email" required autocomplete="off"/><x-teks nama="password" label="Kata sandi awal" type="password" required minlength="8" autocomplete="new-password"/>
<label class="lebar">Peran<select name="peran">@foreach (config('gudang.peran') as $k => $l)<option value="{{ $k }}" @selected(old('peran') === $k)>{{ $l }}</option>@endforeach</select></label>
<button class="tombol utama">Tambah</button></form>
<div class="kartu gulung pengguna"><table><thead><tr><th>Nama</th><th>Email</th><th>Peran dan kata sandi</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>
@foreach ($rows as $u)
<tr><td>{{ $u->name }}</td><td>{{ $u->email }}</td>
<td><form method="post" action="{{ route('pengguna.ubah', $u) }}">@csrf<select name="peran" aria-label="Peran {{ $u->name }}">@foreach (array_keys(config('gudang.peran')) as $k)<option @selected($u->peran === $k)>{{ $k }}</option>@endforeach</select><input type="password" name="password" minlength="8" placeholder="Kata sandi baru" aria-label="Kata sandi baru {{ $u->name }}" autocomplete="new-password"><button class="tombol">Simpan</button></form></td>
<td>@unless ($u->is(auth()->user()))<form method="post" action="{{ route('pengguna.hapus', $u) }}" data-tanya="Hapus akun {{ $u->name }}?">@csrf<button class="tombol">Hapus</button></form>@endunless</td></tr>
@endforeach
</tbody></table></div>
@endsection
