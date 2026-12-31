<?php

namespace App\Http\Controllers;

use App\Gudang\Gudang;
use App\Gudang\Salah;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StokController extends Controller
{
    public function index(Request $r)
    {
        $q = $this->cari(DB::table('stok'), ['kode', 'nama', 'brand', 'part_no', 'lokasi'])->orderBy('nama');
        foreach (['status', 'brand', 'kelas'] as $k) {
            $q->when($this->isian($k), fn ($q, $v) => $q->where($k, $v));
        }
        if ($r->boolean('unduh')) {
            return $this->unduh('Stok Sparepart', ['Kode', 'Nama', 'Brand', 'Part Number', 'Lokasi', 'Satuan', 'Awal', 'Masuk', 'Keluar', 'Stok Akhir', 'Min', 'Maks', 'Status'],
                $q->get()->map(fn ($b) => [$b->kode, $b->nama, $b->brand, $b->part_no, $b->lokasi, $b->satuan, (float) $b->awal, (float) $b->masuk, (float) $b->keluar, (float) $b->akhir,
                    $b->min === null ? null : (float) $b->min, $b->maks === null ? null : (float) $b->maks, config('gudang.status')[$b->status]]));
        }

        return view('stok', ['rows' => $this->halaman($q), 'semua' => DB::table('barang')->count(), 'brands' => $this->pilihan('brand'), 'kelas' => $this->pilihan('kelas')]);
    }

    public function show(int $id)
    {
        $b = DB::table('stok')->find($id) ?? abort(404);
        $saldo = 0;
        $rows = DB::table('transaksi')->where(['barang_id' => $id, 'batal' => false])->orderBy('tanggal')->orderByDesc('awal')->orderByDesc('jenis')->orderBy('id')->get()
            ->each(function ($t) use (&$saldo) {
                $t->saldo = $saldo = round($saldo + ($t->jenis === 'MASUK' ? $t->qty : -$t->qty), 3);
            });

        return view('barang', ['b' => $b, 'rows' => $rows->reverse()]);
    }

    public function create()
    {
        return view('barang_baru');
    }

    public function store(Request $r)
    {
        $d = $r->validate(['nama' => 'required|string|max:200', 'kode' => 'nullable|string|max:40', 'brand' => 'nullable|string|max:80', 'part_no' => 'nullable|string|max:80',
            'satuan' => 'required|string|max:20', ...self::ATURAN_BATAS]);
        $nama = trim(preg_replace('/\s+/u', ' ', $d['nama']));
        if (DB::table('barang')->where('kunci', mb_strtoupper($nama))->exists()) {
            throw new Salah('Barang dengan nama ini sudah ada.');
        }
        $id = DB::table('barang')->insertGetId([...$this->batas($d), 'nama' => $nama, 'kunci' => mb_strtoupper($nama), 'kode' => $d['kode'] ?? '', 'brand' => mb_strtoupper($d['brand'] ?? ''),
            'part_no' => $d['part_no'] ?? '', 'satuan' => mb_strtoupper($d['satuan']), 'sumber' => 'app']);

        return to_route('stok.show', $id)->with('ok', 'Barang ditambahkan. Isi stoknya lewat Barang Masuk.');
    }

    public function update(Request $r, int $id)
    {
        DB::table('barang')->where('id', $id)->exists() || abort(404);
        DB::table('barang')->where('id', $id)->update($this->batas($r->validate(self::ATURAN_BATAS)));

        return to_route('stok.show', $id)->with('ok', 'Lokasi dan batas stok disimpan.');
    }

    private const ATURAN_BATAS = ['lokasi' => 'nullable|string|max:200', 'min' => 'nullable|string|max:20', 'maks' => 'nullable|string|max:20'];

    private function batas(array $d): array
    {
        $baca = function (string $k, string $label) use ($d) {
            $s = $d[$k] ?? null;
            try {
                return $s === null ? null : ($s === '0' ? 0 : Gudang::qty($s));
            } catch (Salah) {
                throw new Salah("$label harus angka, atau dikosongkan.");
            }
        };

        return ['lokasi' => $d['lokasi'] ?? '', 'min' => $baca('min', 'Stok minimum'), 'maks' => $baca('maks', 'Stok maksimum'), 'diubah' => true];
    }

    /** Saran barang saat mengetik; kode yang persis sama tampil paling atas. */
    public function saran()
    {
        return $this->cari(DB::table('stok'), ['kode', 'nama', 'part_no'])->orderByRaw('CASE WHEN kode = ? THEN 0 ELSE 1 END', [$this->isian('q')])->orderBy('nama')
            ->limit(8)->get(['id', 'kode', 'nama', 'satuan', 'lokasi', 'akhir'])->each(fn ($b) => $b->akhir = (float) $b->akhir);
    }
}
