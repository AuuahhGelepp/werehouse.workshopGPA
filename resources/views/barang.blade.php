@extends('dasar')
@section('judul', $b->nama)
@section('isi')
<x-kepala ikon="kotak" :judul="$b->nama" :ket="'Kode '.($b->kode ?: '-').' · '.($b->brand ?: 'tanpa brand').' · part number '.($b->part_no ?: '-')">@if (auth()->user()->bisaMencatat())<a class="tombol utama" href="{{ route('bppb.baru', ['barang' => $b->id]) }}">Keluarkan</a><a class="tombol" href="{{ route('masuk', ['barang' => $b->id]) }}#form">Catat masuk</a>@endif</x-kepala>
<section class="angka"><div><small>Stok akhir</small><strong @class(['m' => $b->akhir < 0])>{{ angka($b->akhir) }}</strong>{{ $b->satuan }} <x-lencana :s="$b->status"/></div><div><small>Stok awal</small><strong>{{ angka($b->awal) }}</strong>opname</div><div><small>Masuk</small><strong>{{ angka($b->masuk) }}</strong>{{ $b->satuan }}</div><div><small>Keluar</small><strong>{{ angka($b->keluar) }}</strong>{{ $b->satuan }}</div></section>
@if (auth()->user()->bisaMencatat())
<form class="kartu isian baris" method="post" action="{{ route('stok.ubah', $b->id) }}">@csrf<x-teks nama="lokasi" label="Lokasi" :nilai="$b->lokasi" maxlength="200"/><x-teks nama="min" label="Stok minimum" :nilai="angka_isian($b->min)" inputmode="decimal"/><x-teks nama="maks" label="Stok maksimum" :nilai="angka_isian($b->maks)" inputmode="decimal"/><button class="tombol">Simpan</button></form>
@else
<p class="kartu">Lokasi: <b>{{ $b->lokasi ?: '-' }}</b> · Stok minimum: <b>{{ $b->min === null ? '-' : angka($b->min) }}</b> · Stok maksimum: <b>{{ $b->maks === null ? '-' : angka($b->maks) }}</b></p>
@endif
<div class="kartu gulung"><h2>Kartu stok</h2><table><thead><tr><th>Tanggal</th><th>Jenis</th><th class="k">Qty</th><th class="k">Saldo</th><th>No dokumen</th><th>Unit</th><th>Penerima</th><th>Keterangan</th></tr></thead><tbody>
@forelse ($rows as $r)
<tr><td class="s">{{ tanggal($r->tanggal) }}</td><td>{{ $r->awal ? 'Stok awal' : ucfirst(strtolower($r->jenis)) }}</td><td class="k">{{ $r->jenis === 'MASUK' ? '+' : '−' }}{{ angka($r->qty) }}</td><td class="k"><b>{{ angka($r->saldo) }}</b></td><td class="mono">@if ($r->bppb_id)<a href="{{ route('bppb.show', $r->bppb_id) }}">{{ $r->no_dok }}</a>@else{{ $r->no_dok ?: ($r->no_po ?: '-') }}@endif</td><td>{{ $r->unit ?: '-' }}</td><td>{{ $r->penerima ?: '-' }}</td><td>{{ $r->keperluan ?: ($r->catatan ?: '-') }}</td></tr>
@empty
<tr><td colspan="8">Belum ada transaksi.</td></tr>
@endforelse
</tbody></table></div>
@endsection
