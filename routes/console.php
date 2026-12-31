<?php

use App\Gudang\Gudang;
use App\Gudang\Salah;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

Artisan::command('gudang:impor {berkas? : Kosongkan untuk memakai Excel di folder data} {--jika-kosong : Lewati bila sudah pernah ada data}', function (Gudang $gudang) {
    if ($this->option('jika-kosong') && DB::table('impor')->exists()) {
        return 0;
    }
    $berkas = $this->argument('berkas') ?? collect(glob(base_path('data/*.xlsx')))->reject(fn ($f) => str_starts_with(basename($f), '~$'))->first();
    if (! $berkas || ! is_file($berkas)) {
        $this->warn('Tidak ada berkas Excel. Muat lewat menu Impor Excel.');

        return $this->option('jika-kosong') ? 0 : 1;
    }
    $this->info('Memuat '.basename($berkas).', tunggu sebentar...');
    try {
        [$t, $n] = $gudang->impor($berkas, basename($berkas));
    } catch (Salah $e) {
        $this->error($e->getMessage());

        return 1;
    }
    $this->info(angka($t).' transaksi dan '.angka($n).' barang dimuat.');
})->purpose('Memuat Excel gudang');

Artisan::command('gudang:admin {email}', function () {
    $sandi = $this->secret('Kata sandi baru, minimal 8 huruf');
    if (mb_strlen((string) $sandi) < 8) {
        $this->error('Kata sandi terlalu pendek.');

        return 1;
    }
    $email = mb_strtolower($this->argument('email'));
    User::updateOrCreate(['email' => $email], ['name' => User::where('email', $email)->value('name') ?? 'Admin', 'password' => $sandi, 'peran' => 'admin']);
    $this->info("Akun admin $email siap dipakai.");
})->purpose('Membuat admin, atau mengganti kata sandinya bila lupa');
