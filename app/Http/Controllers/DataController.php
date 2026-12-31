<?php

namespace App\Http\Controllers;

use App\Gudang\Gudang;
use App\Gudang\Salah;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DataController extends Controller
{
    private const BERTANDA = "CASE t.jenis WHEN 'MASUK' THEN t.qty_asli ELSE -t.qty_asli END";

    public function unit()
    {
        $keluar = fn () => DB::table('transaksi')->where(['jenis' => 'KELUAR', 'batal' => false]);
        $q = $this->cari($keluar()->where('unit', '<>', ''), ['unit'])->selectRaw('unit, COUNT(*) AS n, COUNT(DISTINCT barang_id) AS barang, MAX(tanggal) AS terakhir')->groupBy('unit')->orderByDesc('n')->orderBy('unit');

        return view('unit', ['rows' => $this->halaman($q), 'kosong' => $keluar()->where('unit', '')->count()]);
    }

    /** Barang yang kolom Qty dan Transaksi-nya di Excel tidak sama. */
    public static function bedaKolom(): Collection
    {
        $s = self::BERTANDA;

        return DB::table('transaksi AS t')->join('barang AS b', 'b.id', '=', 't.barang_id')->where('t.sumber', 'excel')
            ->selectRaw("b.id, b.nama, SUM(CASE WHEN ROUND(t.qty_excel, 3) <> $s THEN 1 ELSE 0 END) AS baris, ROUND(SUM(t.qty_excel), 3) AS excel, ROUND(SUM($s), 3) AS hitung")
            ->groupBy('b.id', 'b.nama')->havingRaw("SUM(CASE WHEN ROUND(t.qty_excel, 3) <> $s THEN 1 ELSE 0 END) > 0")->get()
            ->sortBy([fn ($a, $b) => abs($b->excel - $b->hitung) <=> abs($a->excel - $a->hitung), ['nama', 'asc']])->values();
    }

    public function cek(Request $r)
    {
        if ($r->boolean('unduh')) {
            $s = self::BERTANDA;

            return $this->unduh('Beda Qty dan Transaksi', ['Baris di TRANSAKSI', 'Jenis', 'Tanggal', 'Nama Barang', 'Qty', 'Isi kolom Transaksi', 'Menurut Qty'],
                DB::table('transaksi AS t')->join('barang AS b', 'b.id', '=', 't.barang_id')->where('t.sumber', 'excel')->whereRaw("ROUND(t.qty_excel, 3) <> $s")->orderBy('t.baris')
                    ->selectRaw("t.baris, t.jenis, t.tanggal, b.nama, t.qty_asli, t.qty_excel, $s AS s")->get()
                    ->map(fn ($t) => [(int) $t->baris, $t->jenis, $t->tanggal, $t->nama, (float) $t->qty_asli, (float) $t->qty_excel, (float) $t->s]));
        }
        $beda = self::bedaKolom();

        return view('cek', [
            'ubah' => $beda->filter(fn ($r) => (float) $r->excel !== (float) $r->hitung),
            'baris' => $beda->sum('baris'),
            'temuan' => DB::table('temuan')->leftJoin('barang', 'barang.id', '=', 'temuan.barang_id')->orderBy('uraian')->orderBy('nama')->get(['temuan.*', 'barang.nama'])->groupBy('jenis'),
            'minus' => DB::table('stok')->where('status', 'minus')->orderBy('akhir')->get(),
        ]);
    }

    public function impor()
    {
        return view('impor', ['dariAplikasi' => DB::table('transaksi')->where(['sumber' => 'app', 'batal' => false])->count()]);
    }

    public function muat(Request $r, Gudang $gudang)
    {
        $b = $r->file('berkas');
        if (! $b?->isValid()) {
            throw new Salah($b ? 'Berkas gagal diunggah. Ukurannya mungkin melebihi batas server.' : 'Pilih berkas Excel dulu.');
        }
        set_time_limit(300);
        [$t, $n] = $gudang->impor($b->getRealPath(), $b->getClientOriginalName(), $r->input('catatan_app') === 'hapus');

        return to_route('dashboard')->with('ok', angka($t).' transaksi dan '.angka($n).' barang dimuat.');
    }
}
