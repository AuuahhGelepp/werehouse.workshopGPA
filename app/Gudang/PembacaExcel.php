<?php

namespace App\Gudang;

use DateTimeInterface;
use OpenSpout\Reader\XLSX\Options;
use OpenSpout\Reader\XLSX\Reader;

/** Membaca lembar DB dan TRANSAKSI secara mengalir, tanpa memuat seluruh berkas ke memori. */
class PembacaExcel
{
    /** @var array<string, array> */
    public array $barang = [];

    /** @var list<array> */
    public array $transaksi = [];

    /** @var list<array{string, ?string, string}> jenis, kunci barang, uraian */
    public array $temuan = [];

    private array $kembar = [];

    public function __construct(string $berkas, private string $dasar = 'qty')
    {
        $lembar = [];
        try {
            // Berkas unggahan tidak punya akhiran .xlsx, jadi pembacanya ditentukan langsung.
            $pembaca = new Reader(new Options(SHOULD_PRESERVE_EMPTY_ROWS: true));
            $pembaca->open($berkas);
        } catch (\Throwable $e) {
            throw new Salah('Berkas tidak bisa dibaca. Pastikan formatnya .xlsx dan tidak berkata sandi.', previous: $e);
        }
        try {
            foreach ($pembaca->getSheetIterator() as $s) {
                $lembar[$s->getName()] = $s;
            }
            // DB harus dibaca lebih dulu, apa pun urutan lembarnya.
            foreach ($this->baris($lembar, 'DB', ['item code', 'description', 'satuan', 'min']) as $n => $k) {
                $this->bacaBarang($n, $k);
            }
            foreach ($this->baris($lembar, 'TRANSAKSI', ['code', 'tanggal', 'nama material', 'qty', 'transaksi']) as $n => $k) {
                $this->bacaTransaksi($n, $k);
            }
        } finally {
            $pembaca->close();
        }
        if (! $this->transaksi) {
            throw new Salah('Tidak ada transaksi yang bisa dibaca di berkas ini.');
        }
        $this->cariKodeGanda();
    }

    /** Isi sel menjadi teks bersih. Angka 0 dan #N/A di berkas ini berarti kosong. */
    public static function rapi(mixed $v): string
    {
        if ($v === null || $v === 0 || $v === 0.0 || is_bool($v) || $v instanceof DateTimeInterface || $v instanceof \DateInterval) {
            return $v instanceof DateTimeInterface ? $v->format('Y-m-d') : '';
        }
        if (is_float($v)) {
            $v = floor($v) === $v ? number_format($v, 0, '', '') : (string) $v;
        }
        $s = trim(preg_replace('/\s+/u', ' ', (string) $v));

        return $s === '0' || $s === '-' || str_starts_with($s, '#') ? '' : $s;
    }

    public static function kunci(mixed $v): string
    {
        return mb_substr(mb_strtoupper(self::rapi($v)), 0, 250);
    }

    /** Memotong teks yang melebihi panjang kolom database, agar satu sel aneh tidak menggagalkan impor. */
    private static function potong(array $b): array
    {
        foreach (['kode' => 60, 'brand' => 150, 'part_no' => 150, 'satuan' => 30, 'lokasi' => 200, 'kelas' => 80] as $kolom => $maks) {
            $b[$kolom] = mb_substr($b[$kolom], 0, $maks);
        }

        return $b;
    }

    private static function angka(mixed $v): ?float
    {
        return is_int($v) || is_float($v) ? (float) $v : null;
    }

    /** Kolom dicari lewat judulnya, jadi urutan kolom boleh berubah. Judul kedua yang sama menjadi "judul#2". */
    private function baris(array $lembar, string $nama, array $wajib): \Generator
    {
        if (! isset($lembar[$nama])) {
            throw new Salah("Lembar \"$nama\" tidak ada di berkas ini.");
        }
        $posisi = null;
        $n = 0;
        foreach ($lembar[$nama]->getRowIterator() as $baris) {
            $n++;
            $isi = $baris->toArray();
            if ($posisi === null) {
                $posisi = $urut = [];
                foreach ($isi as $i => $j) {
                    $j = mb_strtolower(self::rapi($j));
                    $urut[$j] = ($urut[$j] ?? 0) + 1;
                    $posisi[$urut[$j] === 1 ? $j : "$j#$urut[$j]"] = $i;
                }
                if ($kurang = array_diff($wajib, array_keys($posisi))) {
                    throw new Salah('Kolom '.implode(', ', $kurang)." tidak ada di lembar \"$nama\".");
                }

                continue;
            }
            yield $n => fn (string $kolom) => isset($posisi[$kolom]) ? ($isi[$posisi[$kolom]] ?? null) : null;
        }
    }

    private function bacaBarang(int $n, \Closure $k): void
    {
        $kunci = self::kunci($k('description'));
        if ($kunci === '') {
            return;
        }
        $kode = self::rapi($k('item code'));
        $brand = self::kunci($k('brand/pemasok'));
        if (isset($this->barang[$kunci])) {
            $this->temuan[] = ['nama_ganda', $kunci, "Tertulis lagi di baris $n lembar DB, kode ".($kode ?: 'kosong').', brand '.($brand ?: 'kosong')];

            return;
        }
        $this->barang[$kunci] = self::potong([
            'kunci' => $kunci, 'nama' => mb_substr(self::rapi($k('description')), 0, 250), 'kode' => $kode ?: self::rapi($k('material code yy')), 'brand' => $brand,
            'part_no' => self::rapi($k('part number')), 'satuan' => self::kunci($k('satuan')), 'lokasi' => self::rapi($k('location')),
            'kelas' => self::kunci($k('class 1')), 'kritis' => self::kunci($k('critical')) === 'CRITICAL',
            'min' => self::angka($k('min')), 'maks' => self::angka($k('max')),
        ]);
    }

    private function bacaTransaksi(int $n, \Closure $k): void
    {
        $kunci = self::kunci($k('nama material'));
        if ($kunci === '') {
            return;
        }
        [$kode, $tanggal, $qty] = [self::kunci($k('code')), $k('tanggal'), self::angka($k('qty'))];
        if (! in_array($kode, ['IN', 'OUT'], true) || ! $tanggal instanceof DateTimeInterface || $qty === null || $qty < 0) {
            $this->temuan[] = ['dilewati', null, "Baris $n TRANSAKSI dilewati: kode \"$kode\", tanggal \"".self::rapi($tanggal).'", qty "'.self::rapi($k('qty')).'"'];

            return;
        }
        if (! isset($this->barang[$kunci])) {
            $this->temuan[] = ['tak_ada_db', $kunci, "Dipakai di baris $n TRANSAKSI, tetapi tidak ada di lembar DB"];
            $this->barang[$kunci] = self::potong([
                'kunci' => $kunci, 'nama' => mb_substr(self::rapi($k('nama material')), 0, 250), 'kode' => self::rapi($k('material code')), 'brand' => self::kunci($k('brand')),
                'part_no' => self::rapi($k('part number')), 'satuan' => self::kunci($k('satuan')), 'lokasi' => '', 'kelas' => '', 'kritis' => false, 'min' => null, 'maks' => null,
            ]);
        }
        $keluar = $kode === 'OUT';
        $excel = self::angka($k('transaksi')) ?? 0.0;
        $awal = ! $keluar && self::kunci($k('note')) === 'STOCK OPNAME UNTUK STOCK AWAL';
        $t = [
            'jenis' => $keluar ? 'KELUAR' : 'MASUK', 'awal' => $awal, 'tanggal' => $tanggal->format('Y-m-d'), 'kunci_barang' => $kunci,
            'qty' => $this->dasar === 'transaksi' ? ($keluar ? -$excel : $excel) : $qty, 'qty_asli' => $qty, 'qty_excel' => $excel,
            'no_dok' => $keluar ? self::rapi($k('no gi')) : (self::rapi($k('no gr/gt/ti accurate')) ?: self::rapi($k('no gr/gt/ti yy'))),
            'no_po' => self::rapi($k('no po')) ?: self::rapi($k('po yy')), 'unit' => self::kunci($k('kode unit')), 'penerima' => self::kunci($k('penerima')),
            'devisi' => self::kunci($k('devisi')), 'storeman' => mb_convert_case(self::rapi($k('storeman')), MB_CASE_TITLE),
            'keperluan' => self::rapi($k('keterangan#2')) ?: self::rapi($k('peruntuk')), 'catatan' => self::rapi($k('note')) ?: self::rapi($k('keterangan')), 'baris' => $n,
        ];
        foreach (['no_po' => 200, 'unit' => 200, 'penerima' => 200, 'devisi' => 200, 'storeman' => 200, 'keperluan' => 500, 'catatan' => 500] as $kolom => $maks) {
            $t[$kolom] = mb_substr($t[$kolom], 0, $maks);
        }
        $this->transaksi[] = $t;

        // Hanya baris bernomor dokumen yang bisa disebut kembar; tanpa nomor, isi yang sama bisa wajar.
        if ($t['no_dok'] !== '' && ! $awal) {
            $tanda = md5(serialize(array_diff_key($t, ['baris' => 0, 'qty_excel' => 0, 'qty' => 0])));
            if (isset($this->kembar[$tanda])) {
                $this->temuan[] = ['kembar', $kunci, "Baris $n: $kode $qty pada $t[tanggal], dokumen $t[no_dok], sama persis dengan baris {$this->kembar[$tanda]}"];
            }
            $this->kembar[$tanda] ??= $n;
        }
    }

    private function cariKodeGanda(): void
    {
        $pemakai = [];
        foreach ($this->barang as $b) {
            if ($b['kode'] !== '') {
                $pemakai['k'.$b['kode']][] = $b;
            }
        }
        foreach ($pemakai as $isi) {
            if (count($isi) > 1) {
                foreach ($isi as $b) {
                    $this->temuan[] = ['kode_ganda', $b['kunci'], "Kode $b[kode] dipakai ".count($isi).' barang'];
                }
            }
        }
    }
}
