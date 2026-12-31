@extends('dasar')
@section('judul', 'Register BPPB')
@section('isi')
<x-kepala ikon="berkas" judul="Register BPPB" :ket="angka($rows->total()).' barang keluar'">@if (auth()->user()->bisaMencatat())<a class="tombol utama" href="{{ route('bppb.baru') }}">Buat BPPB</a>@endif<a class="tombol" href="{{ request()->fullUrlWithQuery(['unduh' => 1, 'hal' => null]) }}">Unduh Excel</a></x-kepala>
<x-saring-tanggal petunjuk="Cari barang, nomor, unit, penerima"/>
<div class="kartu gulung"><table><thead><tr><th>Tanggal</th><th>No BPPB / GI</th><th>Barang</th><th class="k">Qty</th><th>Unit</th><th>Penerima</th><th>Storeman</th><th>Keperluan</th></tr></thead><tbody>
@forelse ($rows as $r)
<tr><td class="s">{{ tanggal($r->tanggal) }}</td><td class="mono">@if ($r->bppb_id)<a href="{{ route('bppb.show', $r->bppb_id) }}">{{ $r->no_dok }}</a>@else{{ $r->no_dok ?: '-' }}@endif</td><td><a href="{{ route('stok.show', $r->barang_id) }}">{{ $r->nama }}</a></td><td class="k">{{ angka($r->qty) }} {{ $r->satuan }}</td><td>{{ $r->unit ?: '-' }}</td><td>{{ $r->penerima ?: '-' }}</td><td>{{ $r->storeman ?: '-' }}</td><td>{{ $r->keperluan ?: '-' }}</td></tr>
@empty
<tr><td colspan="8">Tidak ada yang cocok.</td></tr>
@endforelse
</tbody></table></div>
<x-halaman :rows="$rows"/>
@endsection
