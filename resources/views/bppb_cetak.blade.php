@extends('dasar')
@section('judul', $h->nomor)
@section('isi')
<div class="aksi layar"><button class="tombol utama" id="cetak">Cetak</button><a class="tombol" href="{{ route('bppb') }}">Kembali</a>@if (! $h->batal && auth()->user()->bisaMencatat())<form method="post" action="{{ route('bppb.batal', $h->id) }}" data-tanya="Batalkan BPPB ini? Stoknya akan dikembalikan.">@csrf<button class="tombol">Batalkan</button></form>@endif</div>
<article class="kertas"><header><div><b>GLOBAL PAPUA ABADI</b><br>Gudang Sparepart, {{ config('gudang.workshop') }}</div><div><h1>BPPB</h1><span class="mono">{{ $h->nomor }}</span></div></header>
@if ($h->batal)<p class="pesan salah">DIBATALKAN</p>@endif
<dl><dt>Tanggal</dt><dd>{{ tanggal($h->tanggal) }}</dd><dt>Unit</dt><dd>{{ $h->unit ?: '-' }}</dd><dt>Devisi</dt><dd>{{ $h->devisi ?: '-' }}</dd><dt>Keperluan</dt><dd>{{ $h->keperluan }}</dd></dl>
<table><thead><tr><th>No</th><th>Kode</th><th>Nama barang</th><th>Lokasi</th><th class="k">Qty</th><th>Sat.</th></tr></thead><tbody>@foreach ($rows as $r)<tr><td>{{ $loop->iteration }}</td><td class="mono">{{ $r->kode ?: '-' }}</td><td>{{ $r->nama }}</td><td>{{ $r->lokasi ?: '-' }}</td><td class="k">{{ angka($r->qty) }}</td><td>{{ $r->satuan }}</td></tr>@endforeach</tbody></table>
<div class="ttd"><div>Penerima<span>{{ $h->penerima }}</span></div><div>Storeman<span>{{ $h->storeman }}</span></div><div>Disetujui<span></span></div></div></article>
<p class="ket layar">Dicatat oleh {{ $h->pencatat ?? 'akun yang sudah dihapus' }}, {{ tanggal($h->created_at) }} {{ substr($h->created_at, 11, 5) }}</p>
@endsection
