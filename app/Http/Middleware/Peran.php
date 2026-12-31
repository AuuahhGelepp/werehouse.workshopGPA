<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class Peran
{
    public function handle(Request $r, Closure $lanjut, string $peran)
    {
        abort_unless($peran === 'admin' ? $r->user()->admin() : $r->user()->bisaMencatat(), 403);

        return $lanjut($r);
    }
}
