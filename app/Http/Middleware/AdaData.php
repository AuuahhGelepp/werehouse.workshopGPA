<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Sebelum Excel pertama dimuat belum ada yang bisa ditampilkan. */
class AdaData
{
    public function handle(Request $r, Closure $lanjut)
    {
        if (! DB::table('impor')->exists()) {
            return $r->user()->admin() ? to_route('impor') : response()->view('pesan', ['judul' => 'Data belum dimuat', 'isi' => 'Minta admin memuat Excel lebih dulu.']);
        }

        return $lanjut($r);
    }
}
