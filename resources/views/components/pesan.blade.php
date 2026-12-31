@if (session('ok'))<p class="pesan ok" role="status">{{ session('ok') }}</p>@endif
@foreach ([...(session('salah') ? [session('salah')] : []), ...$errors->all()] as $p)<p class="pesan salah" role="alert">{{ $p }}</p>@endforeach
