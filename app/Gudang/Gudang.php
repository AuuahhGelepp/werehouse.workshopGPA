<?php

namespace App\Gudang;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

/** Semua perubahan data gudang lewat kelas ini. */
class Gudang
{
    /** Mengganti data dari Excel. Catatan yang dibuat di aplikasi dipertahankan kecuali $hapusAplikasi. */
    public function impor(string $berkas, string $nama, bool $hapusAplikasi = false): array
    {
        $x = new PembacaExcel($berkas, config('gudang.dasar_hitung'));
        $this->cadangkan();

        DB::transaction(function () use ($x, $nama, $hapusAplikasi) {
            DB::table('transaksi')->when(! $hapusAplikasi, fn ($q) => $q->where('sumber', 'excel'))->delete();
            if ($hapusAplikasi) {
                DB::table('bppb')->delete();
            }
            DB::table('temuan')->delete();

            // Lokasi dan batas yang sudah diubah di aplikasi tidak ditimpa.
            $diubah = DB::table('barang')->where('diubah', true)->get()->keyBy('kunci');
            foreach (array_chunk($x->barang, 500) as $isi) {
                $isi = array_map(function ($b) use ($diubah) {
                    $lama = $diubah->get($b['kunci']);

                    return [...$b, 'sumber' => 'excel', ...($lama ? ['lokasi' => $lama->lokasi, 'min' => $lama->min, 'maks' => $lama->maks] : [])];
                }, $isi);
                DB::table('barang')->upsert($isi, ['kunci'], ['nama', 'kode', 'brand', 'part_no', 'satuan', 'lokasi', 'kelas', 'kritis', 'min', 'maks', 'sumber']);
            }
            $id = DB::table('barang')->pluck('id', 'kunci')->all();
            $hilang = array_values(array_diff_key($id, $x->barang));
            foreach (array_chunk($hilang, 500) as $isi) {
                DB::table('barang')->whereIn('id', $isi)->where('sumber', 'excel')
                    ->whereNotExists(fn ($q) => $q->from('transaksi')->whereColumn('barang_id', 'barang.id'))->delete();
            }
            foreach (array_chunk($x->transaksi, 500) as $isi) {
                DB::table('transaksi')->insert(array_map(function ($t) use ($id) {
                    $t['barang_id'] = $id[$t['kunci_barang']];
                    unset($t['kunci_barang']);

                    return [...$t, 'sumber' => 'excel'];
                }, $isi));
            }
            foreach (array_chunk($x->temuan, 500) as $isi) {
                DB::table('temuan')->insert(array_map(fn ($t) => ['jenis' => $t[0], 'barang_id' => $id[$t[1] ?? ''] ?? null, 'uraian' => Str::limit($t[2], 490)], $isi));
            }
            DB::table('impor')->insert(['waktu' => now(), 'berkas' => Str::limit($nama, 240), 'transaksi' => count($x->transaksi), 'barang' => count($x->barang)]);
        });

        return [count($x->transaksi), count($x->barang)];
    }

    /** Menyalin database SQLite sebelum impor; lima salinan terbaru disimpan. MySQL dicadangkan lewat server-nya. */
    private function cadangkan(): void
    {
        if (DB::getDriverName() !== 'sqlite' || DB::getDatabaseName() === ':memory:' || ! DB::table('impor')->exists()) {
            return;
        }
        $folder = storage_path('app/cadangan');
        File::ensureDirectoryExists($folder);
        DB::statement('VACUUM INTO ?', [$folder.'/gudang-'.now()->format('Ymd-His-v').'.sqlite']);
        $lama = File::glob($folder.'/gudang-*.sqlite');
        sort($lama);
        File::delete(array_slice($lama, 0, -5));
    }

    public static function qty(mixed $s): float
    {
        $t = str_replace(',', '.', trim((string) $s));
        if (! preg_match('/^\d{1,9}(\.\d{1,3})?$/', $t) || (float) $t == 0) {
            throw new Salah('Jumlah harus angka lebih dari 0, misalnya 12 atau 2,5 (tanpa titik ribuan).');
        }

        return (float) $t;
    }

    /** Mengunci baris barang lalu membaca stoknya, supaya dua petugas tidak mengambil stok yang sama. */
    private function kunciBarang(array $ids): \Illuminate\Support\Collection
    {
        sort($ids);
        DB::table('barang')->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get('id');

        return DB::table('stok')->whereIn('id', $ids)->get()->keyBy('id');
    }

    public function catatMasuk(array $d, int $user): void
    {
        DB::transaction(function () use ($d, $user) {
            if (! $this->kunciBarang([(int) $d['barang_id']])->count()) {
                throw new Salah('Pilih barang dari daftar yang muncul saat mengetik.');
            }
            // Kunci yang sama berarti formulir terkirim dua kali; cukup dicatat sekali.
            DB::table('transaksi')->insertOrIgnore([
                'jenis' => 'MASUK', 'tanggal' => $d['tanggal'], 'barang_id' => $d['barang_id'], 'qty' => self::qty($d['qty']), 'no_dok' => $d['no_dok'] ?? '', 'no_po' => $d['no_po'] ?? '',
                'storeman' => $d['storeman'], 'catatan' => $d['catatan'] ?? '', 'sumber' => 'app', 'user_id' => $user, 'kunci' => $d['kunci'],
            ]);
        }, 5);
    }

    /** @param list<array{mixed, mixed}> $baris barang_id dan jumlah. Semua keluar bersama, atau tidak sama sekali. */
    public function buatBppb(array $d, array $baris, int $user): int
    {
        $minta = [];
        foreach ($baris as [$id, $q]) {
            if (blank($id) && blank($q)) {
                continue;
            }
            if (! ctype_digit((string) $id)) {
                throw new Salah('Pilih barang dari daftar yang muncul saat mengetik.');
            }
            $minta[(int) $id] = round(($minta[(int) $id] ?? 0) + self::qty($q), 3);
        }
        if (! $minta) {
            throw new Salah('Tambahkan minimal satu barang.');
        }

        return DB::transaction(function () use ($d, $minta, $user) {
            $awalan = 'BPPB/GDG/'.str_replace('-', '', substr($d['tanggal'], 0, 7)).'/';
            DB::table('nomor_bppb')->insertOrIgnore(['awalan' => $awalan]);
            $akhir = DB::table('nomor_bppb')->where('awalan', $awalan)->lockForUpdate()->value('akhir');
            if ($ada = DB::table('bppb')->where('kunci', $d['kunci'])->lockForUpdate()->value('id')) {
                return $ada; // klik ganda
            }
            $stok = $this->kunciBarang(array_keys($minta));
            foreach ($minta as $id => $q) {
                $b = $stok->get($id) ?? throw new Salah('Pilih barang dari daftar yang muncul saat mengetik.');
                if ($q > $b->akhir) {
                    throw new Salah("Stok $b->nama tidak cukup: tersedia ".angka($b->akhir)." $b->satuan.");
                }
            }
            DB::table('nomor_bppb')->where('awalan', $awalan)->update(['akhir' => ++$akhir]);
            $isi = ['tanggal' => $d['tanggal'], 'unit' => mb_strtoupper($d['unit'] ?? ''), 'penerima' => mb_strtoupper($d['penerima']),
                'devisi' => mb_strtoupper($d['devisi'] ?? ''), 'keperluan' => $d['keperluan'], 'storeman' => $d['storeman'], 'user_id' => $user];
            $nomor = $awalan.sprintf('%04d', $akhir);
            $bppb = DB::table('bppb')->insertGetId([...$isi, 'nomor' => $nomor, 'kunci' => $d['kunci'], 'created_at' => now(), 'updated_at' => now()]);
            foreach ($minta as $id => $q) {
                DB::table('transaksi')->insert([...$isi, 'jenis' => 'KELUAR', 'barang_id' => $id, 'qty' => $q, 'no_dok' => $nomor, 'sumber' => 'app', 'bppb_id' => $bppb]);
            }

            return $bppb;
        }, 5);
    }

    public function batalkanBppb(int $id): void
    {
        DB::transaction(function () use ($id) {
            DB::table('bppb')->where('id', $id)->update(['batal' => true, 'updated_at' => now()]);
            DB::table('transaksi')->where('bppb_id', $id)->update(['batal' => true]);
        }, 5);
    }

    public function batalkanMasuk(int $id): void
    {
        DB::transaction(function () use ($id) {
            $barang = DB::table('transaksi')->where('id', $id)->lockForUpdate()->value('barang_id');
            $stok = $this->kunciBarang([(int) $barang])->first();
            $t = DB::table('transaksi')->where(['id' => $id, 'sumber' => 'app', 'jenis' => 'MASUK', 'batal' => false])->first();
            if (! $t) {
                throw new Salah('Hanya barang masuk yang dicatat di aplikasi yang bisa dibatalkan.');
            }
            if ($stok->akhir < $t->qty) {
                throw new Salah('Tidak bisa dibatalkan karena barangnya sudah dipakai.');
            }
            DB::table('transaksi')->where('id', $id)->update(['batal' => true]);
        }, 5);
    }
}
