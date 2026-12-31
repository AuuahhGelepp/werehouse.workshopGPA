@props(['rows'])
@if ($rows->lastPage() > 1)
<nav class="hal" aria-label="Halaman">@if ($rows->previousPageUrl())<a class="tombol" href="{{ $rows->previousPageUrl() }}">Sebelumnya</a>@endif<span>Halaman {{ $rows->currentPage() }} dari {{ $rows->lastPage() }}</span>@if ($rows->nextPageUrl())<a class="tombol" href="{{ $rows->nextPageUrl() }}">Berikutnya</a>@endif</nav>
@endif
