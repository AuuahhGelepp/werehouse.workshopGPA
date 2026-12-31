@props(['ke', 'ikon', 'juga' => []])
<a href="{{ route($ke) }}" @if (request()->routeIs($ke, ...(array) $juga)) aria-current="page" @endif><x-ikon :n="$ikon"/>{{ $slot }}</a>
