@extends('dasar')
@section('judul', 'Stok Sparepart')
@section('isi')
<x-kepala ikon="kotak" judul="Stok Sparepart" :ket="angka($rows->total()).' dari '.angka($semua).' item · stok akhir = stok awal + masuk − keluar'">@if (auth()->user()->bisaMencatat())<a class="tombol" href="{{ route('stok.baru') }}">Tambah barang</a>@endif<a class="tombol" href="{{ request()->fullUrlWithQuery(['unduh' => 1, 'hal' => null]) }}">Unduh Excel</a></x-kepala>
<form class="saring" data-otomatis><input type="search" name="q" value="{{ is_string(request()->query('q')) ? request()->query('q') : '' }}" placeholder="Cari kode, nama, brand, lokasi" aria-label="Cari">
<select name="status" aria-label="Status"><option value="">Semua status</option>@foreach (config('gudang.status') as $k => $l)<option value="{{ $k }}" @selected(request()->query('status') === $k)>{{ $l }}</option>@endforeach</select>
<x-pilih nama="brand" label="Brand" :isi="$brands" semua="Semua brand"/><x-pilih nama="kelas" label="Kelas" :isi="$kelas" semua="Semua kelas"/><button class="tombol">Cari</button></form>
<div class="kartu gulung"><table><thead><tr><th>Kode</th><th>Nama sparepart / material</th><th>Brand</th><th>Lokasi</th><th>Sat.</th><th class="k">Awal</th><th class="k">Masuk</th><th class="k">Keluar</th><th class="k">Akhir</th><th class="k">Min</th><th>Status</th></tr></thead><tbody>
@forelse ($rows as $r)
<tr><td class="mono">{{ $r->kode ?: '-' }}</td><td><a href="{{ route('stok.show', $r->id) }}">{{ $r->nama }}</a></td><td>{{ $r->brand ?: '-' }}</td><td class="mono">{{ $r->lokasi ?: '-' }}</td><td>{{ $r->satuan }}</td><td class="k">{{ angka($r->awal) }}</td><td class="k">{{ angka($r->masuk) }}</td><td class="k">{{ angka($r->keluar) }}</td><td class="k"><b>{{ angka($r->akhir) }}</b></td><td class="k">{{ $r->min === null ? '-' : angka($r->min) }}</td><td><x-lencana :s="$r->status"/></td></tr>
@empty
<tr><td colspan="11">Tidak ada barang yang cocok.</td></tr>
@endforelse
</tbody></table></div>
<x-halaman :rows="$rows"/>
@endsection
