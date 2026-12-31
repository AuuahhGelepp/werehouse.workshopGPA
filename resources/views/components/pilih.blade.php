@props(['nama', 'label', 'isi', 'semua'])
<select name="{{ $nama }}" aria-label="{{ $label }}"><option value="">{{ $semua }}</option>@foreach ($isi as $v)<option @selected(request()->query($nama) === $v)>{{ $v }}</option>@endforeach</select>
