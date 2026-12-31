@extends('dasar')
@section('judul', 'Cek Data')
@section('isi')
<x-kepala ikon="cek" judul="Cek Data" ket="Hal di Excel yang perlu diperiksa orang gudang"><a class="tombol" href="{{ route('cek', ['unduh' => 1]) }}">Unduh baris bermasalah</a></x-kepala>
<div class="kartu gulung"><h2>Kolom Transaksi tidak sama dengan Qty: {{ angka($baris) }} baris</h2>
<p>Di lembar TRANSAKSI, kolom "Transaksi" seharusnya sama dengan Qty (minus untuk OUT). Pada baris ini isinya berbeda. Stok di Excel dihitung dari kolom itu, jadi stok {{ angka($ubah->count()) }} barang berbeda. Aplikasi ini menghitung dari <b>{{ config('gudang.dasar_hitung') === 'transaksi' ? 'Transaksi' : 'Qty' }}</b>.</p>
<table><thead><tr><th>Barang</th><th class="k">Baris</th><th class="k">Stok di Excel</th><th class="k">Dihitung dari Qty</th><th class="k">Selisih</th></tr></thead><tbody>@foreach ($ubah->take(100) as $r)<tr><td><a href="{{ route('stok.show', $r->id) }}">{{ $r->nama }}</a></td><td class="k">{{ $r->baris }}</td><td class="k">{{ angka($r->excel) }}</td><td class="k"><b>{{ angka($r->hitung) }}</b></td><td class="k">{{ angka($r->hitung - $r->excel) }}</td></tr>@endforeach</tbody></table>
@if ($ubah->count() > 100)<p>Menampilkan 100 selisih terbesar. Rincian per baris ada di berkas unduhan.</p>@endif</div>
<div class="kartu gulung"><h2>Stok minus: {{ $minus->count() }} barang</h2><table><thead><tr><th>Barang</th><th class="k">Awal</th><th class="k">Masuk</th><th class="k">Keluar</th><th class="k">Akhir</th></tr></thead><tbody>@foreach ($minus as $r)<tr><td><a href="{{ route('stok.show', $r->id) }}">{{ $r->nama }}</a></td><td class="k">{{ angka($r->awal) }}</td><td class="k">{{ angka($r->masuk) }}</td><td class="k">{{ angka($r->keluar) }}</td><td class="k"><b>{{ angka($r->akhir) }}</b></td></tr>@endforeach</tbody></table></div>
@foreach (['kembar' => 'Kemungkinan tercatat dua kali', 'kode_ganda' => 'Satu kode dipakai beberapa barang', 'nama_ganda' => 'Nama tertulis lebih dari sekali di DB', 'tak_ada_db' => 'Ada di transaksi, tidak ada di DB', 'dilewati' => 'Baris yang tidak bisa dibaca'] as $k => $judul)
@isset($temuan[$k])
<details class="kartu gulung"><summary>{{ $judul }}: {{ angka($temuan[$k]->count()) }}</summary><table><tbody>@foreach ($temuan[$k] as $r)<tr><td>@if ($r->barang_id)<a href="{{ route('stok.show', $r->barang_id) }}">{{ $r->nama }}</a>@else-@endif</td><td>{{ $r->uraian }}</td></tr>@endforeach</tbody></table></details>
@endisset
@endforeach
@endsection
