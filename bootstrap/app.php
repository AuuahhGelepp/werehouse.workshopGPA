<?php

use App\Gudang\Salah;
use App\Http\Middleware\Pengaman;
use App\Http\Middleware\Peran;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\PostTooLargeException;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withMiddleware(function (Middleware $m): void {
        $m->web(append: Pengaman::class);
        $m->alias(['peran' => Peran::class]);
        $m->redirectUsersTo('/');
    })
    ->withExceptions(function (Exceptions $e): void {
        $kembali = fn (Request $r, string $pesan) => back()->withInput($r->except('password', 'lama', 'password_confirmation', 'berkas'))->with('salah', $pesan);
        $e->dontReport(Salah::class);
        $e->render(fn (Salah $s, Request $r) => $kembali($r, $s->getMessage()));
        $e->render(fn (PostTooLargeException $s, Request $r) => to_route('impor')->with('salah', 'Berkas terlalu besar untuk server ini.'));
        $e->render(fn (HttpException $s, Request $r) => $s->getStatusCode() === 419 ? $kembali($r, 'Halaman sudah kedaluwarsa. Periksa isian lalu kirim lagi.') : null);
    })->create();
