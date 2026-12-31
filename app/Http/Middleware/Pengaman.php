<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class Pengaman
{
    public function handle(Request $r, Closure $lanjut)
    {
        $j = $lanjut($r);
        $j->headers->set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
        $j->headers->set('X-Content-Type-Options', 'nosniff');
        $j->headers->set('Referrer-Policy', 'same-origin');
        $j->headers->set('Cache-Control', 'private, no-store');

        return $j;
    }
}
