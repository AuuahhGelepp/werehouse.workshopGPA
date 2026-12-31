<?php

namespace App\Http\Controllers;

use Illuminate\Database\Query\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Cell\StringCell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\XLSX\Writer;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

abstract class Controller
{
    protected const PER_HALAMAN = 100;

    /** Setiap kata pencarian harus ada di salah satu kolom. */
    protected function cari(Builder $q, array $kolom): Builder
    {
        foreach (preg_split('/\s+/', $this->isian('q'), -1, PREG_SPLIT_NO_EMPTY) as $kata) {
            $pola = '%'.preg_replace('/[!%_]/', '!$0', $kata).'%';
            $q->where(function ($w) use ($kolom, $pola) {
                foreach ($kolom as $k) {
                    $w->orWhereRaw("$k LIKE ? ESCAPE '!'", [$pola]);
                }
            });
        }

        return $q;
    }

    /** Isian dari alamat; selain teks dianggap kosong. */
    protected function isian(string $nama): string
    {
        $v = request()->query($nama);

        return is_string($v) ? mb_substr(trim($v), 0, 100) : '';
    }

    protected function halaman(Builder $q): LengthAwarePaginator
    {
        return $q->paginate(self::PER_HALAMAN, pageName: 'hal')->withQueryString();
    }

    /** Nilai unik sebuah kolom, untuk saran isian dan saringan. */
    protected function pilihan(string $kolom, string $tabel = 'barang'): array
    {
        return DB::table($tabel)->where($kolom, '<>', '')->distinct()->orderBy($kolom)->pluck($kolom)->all();
    }

    protected function unduh(string $nama, array $judul, iterable $baris): BinaryFileResponse
    {
        $berkas = tempnam(sys_get_temp_dir(), 'gudang');
        $penulis = new Writer;
        $penulis->openToFile($berkas);
        $penulis->getCurrentSheet()->setName(mb_substr($nama, 0, 31));
        $penulis->addRow(Row::fromValues($judul));
        foreach ($baris as $r) {
            // Teks yang diawali "=" tetap teks, tidak menjadi rumus.
            $penulis->addRow(new Row(array_map(fn ($v) => is_string($v) ? new StringCell($v) : Cell::fromValue($v), array_values((array) $r))));
        }
        $penulis->close();

        return response()->download($berkas, $nama.' '.today()->toDateString().'.xlsx')->deleteFileAfterSend();
    }
}
