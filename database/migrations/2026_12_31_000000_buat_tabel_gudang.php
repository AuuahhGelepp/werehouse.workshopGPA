<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $t) => $t->string('peran', 10)->default('viewer'));

        Schema::create('barang', function (Blueprint $t) {
            $t->id();
            $kunci = $t->string('kunci', 250)->unique(); // nama huruf besar; Excel mencocokkan barang lewat nama
            if (DB::getDriverName() === 'mysql' || DB::getDriverName() === 'mariadb') {
                $kunci->collation('utf8mb4_bin');
            }
            $t->string('nama', 250);
            foreach (['kode' => 60, 'brand' => 150, 'part_no' => 150, 'satuan' => 30, 'lokasi' => 200, 'kelas' => 80] as $kolom => $panjang) {
                $t->string($kolom, $panjang)->default('');
            }
            $t->boolean('kritis')->default(false);
            $t->decimal('min', 15, 3)->nullable();
            $t->decimal('maks', 15, 3)->nullable();
            $t->boolean('diubah')->default(false); // lokasi dan batas diubah di aplikasi; impor tidak menimpanya
            $t->string('sumber', 10)->default('excel');
            $t->index('kode');
        });

        // Baris penghitung ini juga menjadi kunci antrean, sehingga pembuatan BPPB berjalan satu per satu.
        Schema::create('nomor_bppb', function (Blueprint $t) {
            $t->string('awalan', 30)->primary();
            $t->unsignedInteger('akhir')->default(0);
        });

        Schema::create('bppb', function (Blueprint $t) {
            $t->id();
            $t->string('nomor', 40)->unique();
            $t->date('tanggal');
            foreach (['unit', 'penerima', 'devisi', 'keperluan', 'storeman'] as $kolom) {
                $t->string($kolom, 200)->default('');
            }
            $t->uuid('kunci')->unique(); // mencegah klik ganda tercatat dua kali
            $t->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $t->boolean('batal')->default(false);
            $t->timestamps();
        });

        Schema::create('transaksi', function (Blueprint $t) {
            $t->id();
            $t->string('jenis', 6); // MASUK atau KELUAR
            $t->boolean('awal')->default(false);
            $t->date('tanggal')->index();
            $t->foreignId('barang_id')->constrained('barang');
            $t->decimal('qty', 15, 3);
            $t->decimal('qty_asli', 15, 3)->nullable();  // kolom Qty di Excel
            $t->decimal('qty_excel', 15, 3)->nullable(); // kolom Transaksi di Excel, bertanda
            $t->text('no_dok'); // satu baris Excel bisa memuat belasan nomor GI
            foreach (['no_po', 'unit', 'penerima', 'devisi', 'storeman'] as $kolom) {
                $t->string($kolom, 200)->default('');
            }
            $t->string('keperluan', 500)->default('');
            $t->string('catatan', 500)->default('');
            $t->string('sumber', 10);
            $t->unsignedInteger('baris')->nullable();
            $t->foreignId('bppb_id')->nullable()->constrained('bppb')->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $t->uuid('kunci')->nullable()->unique();
            $t->boolean('batal')->default(false);
        });

        Schema::create('temuan', function (Blueprint $t) {
            $t->id();
            $t->string('jenis', 20);
            $t->unsignedBigInteger('barang_id')->nullable();
            $t->string('uraian', 500);
        });

        Schema::create('impor', function (Blueprint $t) {
            $t->id();
            $t->dateTime('waktu');
            $t->string('berkas', 250);
            $t->unsignedInteger('transaksi');
            $t->unsignedInteger('barang');
        });

        DB::statement("CREATE VIEW stok AS
            SELECT x.*, CASE WHEN akhir < 0 THEN 'minus' WHEN min IS NOT NULL AND akhir < min THEN 'order' WHEN akhir = 0 THEN 'habis' ELSE 'aman' END AS status
            FROM (SELECT b.*, COALESCE(t.awal, 0) AS awal, COALESCE(t.masuk, 0) AS masuk, COALESCE(t.keluar, 0) AS keluar,
                    ROUND(COALESCE(t.awal, 0) + COALESCE(t.masuk, 0) - COALESCE(t.keluar, 0), 3) AS akhir, t.terakhir
                  FROM barang b LEFT JOIN (
                    SELECT barang_id, SUM(CASE WHEN awal = 1 THEN qty ELSE 0 END) AS awal,
                      SUM(CASE WHEN jenis = 'MASUK' AND awal = 0 THEN qty ELSE 0 END) AS masuk,
                      SUM(CASE WHEN jenis = 'KELUAR' THEN qty ELSE 0 END) AS keluar, MAX(tanggal) AS terakhir
                    FROM transaksi WHERE batal = 0 GROUP BY barang_id) t ON t.barang_id = b.id) x");
    }

    public function down(): void
    {
        DB::statement('DROP VIEW IF EXISTS stok');
        foreach (['impor', 'temuan', 'transaksi', 'bppb', 'nomor_bppb', 'barang'] as $tabel) {
            Schema::dropIfExists($tabel);
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('peran'));
    }
};
