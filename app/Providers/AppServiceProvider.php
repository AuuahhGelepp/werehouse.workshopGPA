<?php

namespace App\Providers;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        View::composer('dasar', function ($v) {
            $impor = DB::table('impor')->orderByDesc('id')->first();
            $v->with(['terakhirImpor' => $impor, 'dataSampai' => $impor ? DB::table('transaksi')->where('batal', false)->max('tanggal') : null]);
        });
    }
}
