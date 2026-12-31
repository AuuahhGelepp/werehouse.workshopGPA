@extends('dasar')
@section('judul', 'Barang Masuk')
@section('isi')
<x-kepala ikon="masuk" judul="Barang Masuk" :ket="angka($rows->total()).' transaksi, termasuk stok opname awal'"><a class="tombol" href="{{ request()->fullUrlWithQuery(['unduh' => 1, 'hal' => null]) }}">Unduh Excel</a></x-kepala>
@if (auth()->user()->bisaMencatat())
<form class="kartu isian" id="form" method="post" action="{{ route('masuk') }}">@csrf<h2>Catat barang masuk</h2><input type="hidden" name="kunci" value="{{ old('kunci', (string) Str::uuid()) }}">
<label class="lebar">Barang<x-barang-input :b="$pilih"/></label><x-teks nama="qty" label="Jumlah" inputmode="decimal" required/><x-teks nama="tanggal" label="Tanggal" type="date" :nilai="today()->toDateString()" required :max="today()->toDateString()"/><x-teks nama="no_dok" label="Nomor GR"/><x-teks nama="no_po" label="Nomor PO"/><x-teks nama="storeman" label="Storeman" list="l-storeman" required/><x-teks nama="catatan" label="Catatan"/><button class="tombol utama">Simpan</button></form>
<x-saran id="storeman" :isi="$storeman"/>
@endif
<x-saring-tanggal petunjuk="Cari barang, GR, PO"/>
<div class="kartu gulung"><table><thead><tr><th>Tanggal</th><th>Barang</th><th class="k">Qty</th><th>No GR</th><th>No PO</th><th>Catatan</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>
@forelse ($rows as $r)
<tr><td class="s">{{ tanggal($r->tanggal) }}</td><td><a href="{{ route('stok.show', $r->barang_id) }}">{{ $r->nama }}</a></td><td class="k">{{ angka($r->qty) }} {{ $r->satuan }}</td><td class="mono">{{ $r->no_dok ?: '-' }}</td><td class="mono">{{ $r->no_po ?: '-' }}</td><td>{{ $r->catatan ?: '-' }}</td><td>@if ($r->sumber === 'app' && auth()->user()->bisaMencatat())<form method="post" action="{{ route('masuk.batal', $r->id) }}" data-tanya="Batalkan barang masuk ini?">@csrf<button class="tombol kecil">Batalkan</button></form>@endif</td></tr>
@empty
<tr><td colspan="7">Tidak ada yang cocok.</td></tr>
@endforelse
</tbody></table></div>
<x-halaman :rows="$rows"/>
@endsection
