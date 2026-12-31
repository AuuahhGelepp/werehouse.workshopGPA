@props(['id', 'isi'])
<datalist id="l-{{ $id }}">@foreach ($isi as $v)<option value="{{ $v }}">@endforeach</datalist>
