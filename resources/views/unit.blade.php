@extends('dasar')
@section('judul', 'Pemakaian Unit')
@section('isi')
<x-kepala ikon="truk" judul="Pemakaian Unit" :ket="angka($rows->total()).' kode unit · '.angka($kosong).' barang keluar tidak mencantumkan unit'"/>
<form class="saring"><input type="search" name="q" value="{{ is_string(request()->query('q')) ? request()->query('q') : '' }}" placeholder="Cari kode unit" aria-label="Cari"><button class="tombol">Cari</button></form>
<div class="kartu gulung"><table><thead><tr><th>Unit</th><th class="k">Barang keluar</th><th class="k">Jenis barang</th><th>Terakhir</th></tr></thead><tbody>
@forelse ($rows as $r)<tr><td><a href="{{ route('bppb', ['q' => $r->unit]) }}">{{ $r->unit }}</a></td><td class="k">{{ angka($r->n) }}</td><td class="k">{{ angka($r->barang) }}</td><td>{{ tanggal($r->terakhir) }}</td></tr>@empty<tr><td colspan="4">Tidak ada yang cocok.</td></tr>@endforelse
</tbody></table></div>
<x-halaman :rows="$rows"/>
@endsection
