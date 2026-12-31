@props(['ikon', 'judul', 'ket'])
<div class="kepala"><span class="kotak-ikon"><x-ikon :n="$ikon"/></span><div><h1>{{ $judul }}</h1><p>{{ $ket }}</p></div><div class="aksi">{{ $slot }}</div></div>
