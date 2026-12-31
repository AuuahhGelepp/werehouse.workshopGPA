<?php

use App\Http\Controllers\AkunController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DataController;
use App\Http\Controllers\StokController;
use App\Http\Controllers\TransaksiController;
use App\Http\Middleware\AdaData;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->controller(AkunController::class)->group(function () {
    Route::get('/login', 'formMasuk')->name('login');
    Route::post('/login', 'masuk');
    Route::get('/pasang', 'formPasang')->name('pasang');
    Route::post('/pasang', 'pasang');
});

Route::middleware(['auth', 'auth.session'])->group(function () {
    Route::post('/logout', [AkunController::class, 'keluar'])->name('logout');
    Route::get('/akun', [AkunController::class, 'akun'])->name('akun');
    Route::post('/akun', [AkunController::class, 'gantiSandi']);

    // Semua peran boleh melihat.
    Route::middleware(AdaData::class)->group(function () {
        Route::get('/', DashboardController::class)->name('dashboard');
        Route::get('/stok', [StokController::class, 'index'])->name('stok');
        Route::get('/stok/{id}', [StokController::class, 'show'])->whereNumber('id')->name('stok.show');
        Route::get('/api/barang', [StokController::class, 'saran'])->name('saran');
        Route::get('/masuk', [TransaksiController::class, 'masuk'])->name('masuk');
        Route::get('/bppb', [TransaksiController::class, 'bppb'])->name('bppb');
        Route::get('/bppb/{id}', [TransaksiController::class, 'lihatBppb'])->whereNumber('id')->name('bppb.show');
        Route::get('/unit', [DataController::class, 'unit'])->name('unit');
        Route::get('/cek', [DataController::class, 'cek'])->name('cek');

        Route::middleware('peran:editor')->group(function () {
            Route::get('/stok/baru', [StokController::class, 'create'])->name('stok.baru');
            Route::post('/stok/baru', [StokController::class, 'store']);
            Route::post('/stok/{id}', [StokController::class, 'update'])->whereNumber('id')->name('stok.ubah');
            Route::post('/masuk', [TransaksiController::class, 'simpanMasuk']);
            Route::post('/masuk/{id}/batal', [TransaksiController::class, 'batalMasuk'])->whereNumber('id')->name('masuk.batal');
            Route::get('/bppb/baru', [TransaksiController::class, 'buatBppb'])->name('bppb.baru');
            Route::post('/bppb/baru', [TransaksiController::class, 'simpanBppb']);
            Route::post('/bppb/{id}/batal', [TransaksiController::class, 'batalBppb'])->whereNumber('id')->name('bppb.batal');
        });
    });

    Route::middleware('peran:admin')->group(function () {
        Route::get('/impor', [DataController::class, 'impor'])->name('impor');
        Route::post('/impor', [DataController::class, 'muat']);
        Route::get('/pengguna', [AkunController::class, 'pengguna'])->name('pengguna');
        Route::post('/pengguna', [AkunController::class, 'tambahPengguna']);
        Route::post('/pengguna/{user}', [AkunController::class, 'ubahPengguna'])->name('pengguna.ubah');
        Route::post('/pengguna/{user}/hapus', [AkunController::class, 'hapusPengguna'])->name('pengguna.hapus');
    });
});
