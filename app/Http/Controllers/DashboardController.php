<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __invoke()
    {
        $transaksi = fn () => DB::table('transaksi')->where('batal', false);
        $status = DB::table('stok')->selectRaw('status, COUNT(*) AS n')->groupBy('status')->pluck('n', 'status');
        $bulan = $transaksi()->selectRaw("SUBSTR(tanggal, 1, 7) AS b, SUM(CASE WHEN jenis = 'MASUK' AND awal = 0 THEN 1 ELSE 0 END) AS masuk, SUM(CASE WHEN jenis = 'KELUAR' THEN 1 ELSE 0 END) AS keluar")
            ->groupBy('b')->orderByDesc('b')->limit(6)->get()->reverse()->values()
            ->each(fn ($b) => $b->nama = BULAN[(int) substr($b->b, 5) - 1]);

        return view('dashboard', [
            'status' => $status,
            'total' => $status->sum(),
            'bulan' => $bulan,
            'kini' => $bulan->last(),
            'kelas' => DB::table('stok')->selectRaw('kelas, COUNT(*) AS n')->where('status', 'order')->where('kelas', '<>', '')->groupBy('kelas')->orderByDesc('n')->orderBy('kelas')->limit(6)->get(),
            'tanpaMin' => DB::table('stok')->whereNull('min')->where('akhir', '>', 0)->count(),
            'tanpaGerak' => DB::table('stok')->where('status', 'habis')->whereNull('terakhir')->count(),
            'diam' => DB::table('stok')->where('akhir', '>', 0)->whereNotIn('id', $transaksi()->where('jenis', 'KELUAR')->select('barang_id'))->count(),
            'beda' => DataController::bedaKolom()->filter(fn ($r) => (float) $r->excel !== (float) $r->hitung)->count(),
            'order' => DB::table('stok')->where('status', 'order')->orderByDesc('kritis')->orderByRaw('akhir * 1.0 / min')->orderByDesc('min')->limit(8)->get(),
            'baru' => $transaksi()->join('barang', 'barang.id', '=', 'transaksi.barang_id')->where('jenis', 'KELUAR')
                ->orderByDesc('tanggal')->orderByDesc('transaksi.id')->limit(8)->get(['transaksi.*', 'barang.nama', 'barang.satuan']),
        ]);
    }
}
