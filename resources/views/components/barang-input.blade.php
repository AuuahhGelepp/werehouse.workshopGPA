@props(['b' => null, 'nama' => 'barang_id'])
<div class="cari-barang"><input type="hidden" name="{{ $nama }}" value="{{ $b?->id }}"><input type="text" value="{{ $b?->nama }}" placeholder="Ketik nama, kode, atau part number" autocomplete="off" aria-label="Barang"><ul hidden></ul></div>
