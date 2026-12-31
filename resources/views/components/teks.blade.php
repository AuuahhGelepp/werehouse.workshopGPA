@props(['nama', 'label', 'type' => 'text', 'nilai' => ''])
<label>{{ $label }}<input type="{{ $type }}" name="{{ $nama }}" @if ($type !== 'password') value="{{ is_array(old($nama)) ? '' : old($nama, $nilai) }}" @endif {{ $attributes }}></label>
