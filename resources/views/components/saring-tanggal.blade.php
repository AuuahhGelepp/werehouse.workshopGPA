@props(['petunjuk'])
@php($isi = fn ($k) => is_string(request()->query($k)) ? request()->query($k) : '')
<form class="saring"><input type="search" name="q" value="{{ $isi('q') }}" placeholder="{{ $petunjuk }}" aria-label="Cari"><label>Dari<input type="date" name="dari" value="{{ $isi('dari') }}"></label><label>Sampai<input type="date" name="sampai" value="{{ $isi('sampai') }}"></label><button class="tombol">Cari</button></form>
