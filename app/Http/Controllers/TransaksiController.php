<?php

namespace App\Http\Controllers;

use App\Gudang\Gudang;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransaksiController extends Controller
{
    private const ATURAN = ['kunci' => 'required|uuid', 'tanggal' => 'required|date_format:Y-m-d|after:2000-01-01|before_or_equal:today', 'storeman' => 'required|string|max:80'];

    public function __construct(private Gudang $gudang) {}

    public function masuk(Request $r)
    {
        return $this->daftar($r, 'masuk', 'MASUK', 'Barang Masuk', fn () => [
            'pilih' => $this->barang(old('barang_id', $this->isian('barang'))), 'storeman' => $this->pilihan('storeman', 'transaksi'),
        ]);
    }

    public function simpanMasuk(Request $r)
    {
        $d = $r->validate([...self::ATURAN, 'barang_id' => 'required|integer', 'qty' => 'required|string|max:20', 'no_dok' => 'nullable|string|max:80', 'no_po' => 'nullable|string|max:80', 'catatan' => 'nullable|string|max:300']);
        $this->gudang->catatMasuk($d, $r->user()->id);

        return to_route('masuk')->with('ok', 'Barang masuk dicatat.');
    }

    public function batalMasuk(int $id)
    {
        $this->gudang->batalkanMasuk($id);

        return to_route('masuk')->with('ok', 'Barang masuk dibatalkan.');
    }

    public function bppb(Request $r)
    {
        return $this->daftar($r, 'bppb', 'KELUAR', 'Register BPPB');
    }

    public function buatBppb()
    {
        $id = array_values((array) old('barang_id', [$this->isian('barang')]));
        $qty = array_values((array) old('qty', []));

        return view('bppb_baru', [
            'baris' => array_map(fn ($i, $n) => [$this->barang($i), is_string($qty[$n] ?? null) ? $qty[$n] : ''], $id, array_keys($id)),
            'storeman' => $this->pilihan('storeman', 'transaksi'), 'unit' => $this->pilihan('unit', 'transaksi'), 'devisi' => $this->pilihan('devisi', 'transaksi'),
        ]);
    }

    public function simpanBppb(Request $r)
    {
        $d = $r->validate([...self::ATURAN, 'penerima' => 'required|string|max:80', 'unit' => 'nullable|string|max:80', 'devisi' => 'nullable|string|max:80', 'keperluan' => 'required|string|max:200',
            'barang_id' => 'required|array|max:100', 'barang_id.*' => 'nullable|string|max:20', 'qty' => 'required|array|max:100', 'qty.*' => 'nullable|string|max:20']);
        $baris = array_map(null, array_values($d['barang_id']), array_values($d['qty']));

        return to_route('bppb.show', $this->gudang->buatBppb($d, $baris, $r->user()->id));
    }

    public function lihatBppb(int $id)
    {
        $h = DB::table('bppb')->leftJoin('users', 'users.id', '=', 'bppb.user_id')->where('bppb.id', $id)->first(['bppb.*', 'users.name AS pencatat']) ?? abort(404);
        $rows = DB::table('transaksi')->join('barang', 'barang.id', '=', 'transaksi.barang_id')->where('bppb_id', $id)->orderBy('transaksi.id')
            ->get(['transaksi.qty', 'barang.nama', 'barang.kode', 'barang.satuan', 'barang.lokasi']);

        return view('bppb_cetak', compact('h', 'rows'));
    }

    public function batalBppb(int $id)
    {
        $this->gudang->batalkanBppb($id);

        return to_route('bppb.show', $id)->with('ok', 'BPPB dibatalkan dan stoknya dikembalikan.');
    }

    private function barang(mixed $id): ?object
    {
        return is_scalar($id) && ctype_digit((string) $id) ? DB::table('barang')->find($id, ['id', 'nama']) : null;
    }

    private function daftar(Request $r, string $tampilan, string $jenis, string $nama, ?\Closure $lain = null)
    {
        $q = DB::table('transaksi AS t')->join('barang AS b', 'b.id', '=', 't.barang_id')->where(['t.jenis' => $jenis, 't.batal' => false])->orderByDesc('t.tanggal')->orderByDesc('t.id');
        $this->cari($q, ['b.nama', 'b.kode', 't.no_dok', 't.no_po', 't.unit', 't.penerima', 't.storeman', 't.keperluan']);
        foreach (['dari' => '>=', 'sampai' => '<='] as $k => $op) {
            if (preg_match('/^\d{4}-\d\d-\d\d$/', $this->isian($k))) {
                $q->where('t.tanggal', $op, $this->isian($k));
            }
        }
        if ($r->boolean('unduh')) {
            return $this->unduh($nama, ['Tanggal', 'No Dokumen', 'No PO', 'Kode', 'Nama Barang', 'Qty', 'Satuan', 'Unit', 'Penerima', 'Devisi', 'Storeman', 'Keperluan', 'Catatan'],
                $q->get(['t.tanggal', 't.no_dok', 't.no_po', 'b.kode', 'b.nama', 't.qty', 'b.satuan', 't.unit', 't.penerima', 't.devisi', 't.storeman', 't.keperluan', 't.catatan'])->each(fn ($t) => $t->qty = (float) $t->qty));
        }

        return view($tampilan, ['rows' => $this->halaman($q->select('t.*', 'b.nama', 'b.kode', 'b.satuan')), ...($lain ? $lain() : [])]);
    }
}
