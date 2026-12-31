<?php

namespace Tests\Feature;

use App\Gudang\Gudang;
use App\Gudang\Salah;
use App\Models\User;
use DateTimeImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\XLSX\Writer;
use Tests\TestCase;

class GudangTest extends TestCase
{
    use RefreshDatabase;

    protected bool $dropViews = true;

    private const JUDUL = ['code', 'Tanggal', 'Material Code', 'Nama Material', 'Qty', 'SATUAN', 'NO GI', 'NO GR/GT/TI ACCURATE', 'Keterangan', 'Keterangan', 'Kode Unit', 'Note', 'Transaksi '];

    private const DB = [[101, 'BAUT M8', 'PCS', 'RAK 1', 20], [101, 'Oli', 'LTR', null, 'CONTAINER B'], [7, 'Filter', 'PCS', null, 5], [8, 'filter', 'PCS', null, 5]];

    private Gudang $gudang;

    protected function setUp(): void
    {
        parent::setUp();
        $this->gudang = app(Gudang::class);
        $this->gudang->impor($this->excel([
            $this->baris('IN', 'Baut  m8', 10, note: 'Stock Opname untuk stock awal'), $this->baris('IN', 'BAUT M8', 5), $this->baris('OUT', 'baut M8', 3), $this->baris('OUT', 'Oli', 1, -209),
        ], self::DB), 'a.xlsx');
    }

    private function excel(array $transaksi, array $db = [], array $judul = self::JUDUL): string
    {
        $f = tempnam(sys_get_temp_dir(), 'uji');
        $w = new Writer;
        $w->openToFile($f);
        $w->getCurrentSheet()->setName('TRANSAKSI'); // sengaja sebelum DB
        $tgl = (new Style)->withFormat('yyyy-mm-dd');
        foreach ([$judul, ...$transaksi] as $r) {
            $w->addRow(new Row(array_map(fn ($v) => Cell::fromValue($v, $v instanceof DateTimeImmutable ? $tgl : null), $r)));
        }
        $w->addNewSheetAndMakeItCurrent()->setName('DB');
        foreach ([['Item Code', 'DESCRIPTION', 'Satuan', 'LOCATION', 'MIN'], ...$db] as $r) {
            $w->addRow(Row::fromValues($r));
        }
        $w->close();

        return $f;
    }

    private function baris(string $kode, string $nama, float $qty, ?float $trans = null, ?string $note = null, ?string $gi = null): array
    {
        return [$kode, new DateTimeImmutable('2026-07-24'), 0, $nama, $qty, 'PCS', $gi, null, null, null, null, $note, $trans ?? ($kode === 'IN' ? $qty : -$qty)];
    }

    private function stok(string $nama): object
    {
        return DB::table('stok')->where('kunci', mb_strtoupper($nama))->first();
    }

    private function form(array $isi = []): array
    {
        return [...['kunci' => (string) Str::uuid(), 'tanggal' => today()->toDateString(), 'storeman' => 'Jian', 'penerima' => 'Yusuf', 'keperluan' => 'uji'], ...$isi];
    }

    private function akun(string $peran): User
    {
        return User::create(['name' => $peran, 'email' => "$peran@contoh.test", 'password' => 'rahasia-123', 'peran' => $peran]);
    }

    private function gagal(\Closure $f): void
    {
        try {
            $f();
        } catch (Salah) {
            $this->addToAssertionCount(1);

            return;
        }
        $this->fail('Seharusnya ditolak.');
    }

    public function test_impor(): void
    {
        $b = $this->stok('baut m8');
        $this->assertEquals([10, 5, 3, 12, 'order'], [$b->awal, $b->masuk, $b->keluar, $b->akhir, $b->status]);
        $this->assertSame('order', $this->stok('filter')->status);
        $o = $this->stok('oli');
        $this->assertEquals([-1, null, 'minus'], [$o->akhir, $o->min, $o->status]);
        $this->assertEqualsCanonicalizing(['nama_ganda', 'kode_ganda'], DB::table('temuan')->distinct()->pluck('jenis')->all());
    }

    public function test_kolom_dasar_hitung_bisa_diganti(): void
    {
        config(['gudang.dasar_hitung' => 'transaksi']);
        $this->gudang->impor($this->excel([$this->baris('OUT', 'Oli', 1, -209)], self::DB), 'b.xlsx');
        $this->assertEquals(-209, $this->stok('oli')->akhir);
        $this->actingAs($this->akun('viewer'))->get('/cek')->assertOk()->assertSee('1 baris');
    }

    public function test_impor_gagal_tidak_merusak_data(): void
    {
        file_put_contents($rusak = tempnam(sys_get_temp_dir(), 'uji'), 'bukan excel');
        foreach ([$rusak, $this->excel([]), $this->excel([$this->baris('IN', 'x', 1)], judul: array_fill(0, 13, 'a'))] as $f) {
            $this->gagal(fn () => $this->gudang->impor($f, 'b.xlsx'));
        }
        $this->assertEquals(12, $this->stok('baut m8')->akhir);
    }

    public function test_impor_ulang_mempertahankan_catatan_aplikasi(): void
    {
        $admin = $this->akun('admin');
        $id = $this->stok('baut m8')->id;
        $this->gudang->buatBppb($this->form(), [[$id, '2']], $admin->id);
        $this->actingAs($admin)->post("/stok/$id", ['lokasi' => 'RAK 9', 'min' => '1'])->assertRedirect();
        $f = $this->excel([$this->baris('IN', 'BAUT M8', 50)], [self::DB[0]]);
        $this->gudang->impor($f, 'b.xlsx');
        $b = $this->stok('baut m8');
        $this->assertEquals([$id, 48, 'RAK 9', 1], [$b->id, $b->akhir, $b->lokasi, $b->min]);
        $this->assertNull(DB::table('barang')->where('kunci', 'OLI')->first());
        $this->post('/impor', ['berkas' => new UploadedFile($f, 'c.xlsx', null, null, true), 'catatan_app' => 'hapus'])->assertRedirect('/')->assertSessionHas('ok');
        $this->assertEquals(50, $this->stok('baut m8')->akhir);
    }

    public function test_bppb(): void
    {
        $u = $this->akun('editor')->id;
        $id = $this->stok('baut m8')->id;
        $f = $this->form();
        $a = $this->gudang->buatBppb($f, [[$id, '2,5'], ['', '']], $u);
        $this->assertSame($a, $this->gudang->buatBppb($f, [[$id, '2,5']], $u)); // klik ganda
        $this->assertEquals(9.5, $this->stok('baut m8')->akhir);
        foreach ([[[$id, '5'], [$id, '5']], [[$id, '0']], [[$id, '1.000,5']], [['', '3']], [['99999', '1']], []] as $isi) {
            $this->gagal(fn () => $this->gudang->buatBppb($this->form(), $isi, $u));
        }
        $b = $this->gudang->buatBppb($this->form(), [[$id, '1']], $u);
        $this->assertSame(['0001', '0002'], DB::table('bppb')->orderBy('id')->pluck('nomor')->map(fn ($n) => substr($n, -4))->all());
        $this->gudang->batalkanBppb($a);
        $this->gudang->batalkanBppb($b);
        $this->assertEquals(12, $this->stok('baut m8')->akhir);
    }

    public function test_masuk_dan_batal(): void
    {
        $id = $this->stok('oli')->id;
        $this->actingAs($this->akun('editor'));
        $f = $this->form(['barang_id' => $id, 'qty' => '5']);
        $this->post('/masuk', $f)->assertSessionHas('ok');
        $this->post('/masuk', $f); // klik ganda
        $this->assertEquals(4, $this->stok('oli')->akhir);
        $this->post('/masuk', $this->form(['barang_id' => $id, 'qty' => '1', 'tanggal' => '2999-01-01']))->assertSessionHasErrors('tanggal');
        $t = DB::table('transaksi')->where('sumber', 'app')->value('id');
        $this->post('/bppb/baru', $this->form(['barang_id' => [(string) $id], 'qty' => ['4']]))->assertSessionHasNoErrors();
        $this->post("/masuk/$t/batal")->assertSessionHas('salah'); // sudah dipakai
        $this->post('/masuk/1/batal')->assertSessionHas('salah'); // dari Excel
        $this->assertEquals(0, $this->stok('oli')->akhir);
    }

    public function test_semua_halaman(): void
    {
        $id = $this->stok('baut m8')->id;
        $this->actingAs($this->akun('admin'));
        foreach (['/', '/stok', '/stok?q=baut+rak&status=order', '/stok?q=%25', '/stok?q[]=a&status[]=b&hal[]=1', "/stok/$id", '/stok/baru', '/masuk', "/masuk?barang=$id", '/bppb', '/bppb?dari=salah', '/bppb/baru', "/bppb/baru?barang=$id",
            '/unit', '/cek', '/impor', '/pengguna', '/akun', '/stok?unduh=1', '/bppb?unduh=1', '/masuk?unduh=1', '/cek?unduh=1', '/stok?hal=999'] as $u) {
            $this->assertSame(200, $this->get($u)->getStatusCode(), $u);
        }
        $this->get('/stok/99999')->assertNotFound();
        $this->get('/api/barang?q=101')->assertJsonCount(2)->assertJsonPath('0.akhir', 12);
        $r = $this->followingRedirects()->post('/bppb/baru', $this->form(['barang_id' => [(string) $id], 'qty' => ['1'], 'penerima' => '<script>x']));
        $r->assertSee('BPPB/GDG/')->assertSee('&lt;SCRIPT&gt;', false)->assertDontSee('<SCRIPT>', false);
    }

    public function test_unduhan_tidak_menjadi_rumus(): void
    {
        $this->actingAs($this->akun('editor'));
        $this->post('/stok/baru', ['nama' => '=1+1', 'satuan' => 'pcs'])->assertSessionHas('ok');
        $this->post('/stok/baru', ['nama' => ' =1+1 ', 'satuan' => 'pcs'])->assertSessionHas('salah');
        $f = $this->get('/stok?unduh=1&q=%3D1')->assertOk()->baseResponse->getFile()->getPathname();
        $zip = new \ZipArchive;
        $zip->open($f);
        $xml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $this->assertStringNotContainsString('<f>', $xml);
        $this->assertStringContainsString('=1+1', $xml.$zip->getFromName('xl/sharedStrings.xml'));
    }

    public function test_peran(): void
    {
        $id = $this->stok('baut m8')->id;
        $this->get('/')->assertRedirect('/login');
        $this->get('/api/barang?q=a')->assertRedirect('/login');

        $v = $this->akun('viewer')->id;
        $this->actingAs(User::find($v));
        $this->get('/')->assertOk()->assertSee('hanya bisa melihat data')->assertDontSee('Buat BPPB');
        $this->get('/masuk')->assertOk()->assertDontSee('Catat barang masuk');
        foreach (['/bppb/baru', '/stok/baru', '/impor', '/pengguna'] as $u) {
            $this->get($u)->assertForbidden();
        }
        foreach (['/bppb/baru', '/masuk', '/stok/baru', "/stok/$id", '/bppb/1/batal', '/masuk/1/batal', '/impor', '/pengguna', "/pengguna/$v", "/pengguna/$v/hapus"] as $u) {
            $this->post($u)->assertForbidden();
        }
        $this->flushSession();
        $this->actingAs($this->akun('editor'));
        $this->get('/bppb/baru')->assertOk();
        $this->get('/impor')->assertForbidden();
        $this->post('/pengguna', ['peran' => 'admin'])->assertForbidden();
    }

    public function test_akun(): void
    {
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5'])->get('/pasang')->assertNotFound();
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])->get('/login')->assertRedirect('/pasang');
        $isi = ['name' => 'Admin', 'email' => 'Admin@Contoh.test', 'password' => 'rahasia-123'];
        $this->post('/pasang', $isi)->assertRedirect('/');
        $admin = User::sole();
        $this->assertTrue($admin->admin());
        $this->post("/pengguna/$admin->id", ['peran' => 'viewer'])->assertSessionHas('salah'); // admin terakhir
        $this->post('/pengguna', ['name' => 'B', 'email' => 'b@contoh.test', 'password' => 'rahasia-456', 'peran' => 'viewer'])->assertSessionHas('ok');
        $this->post('/logout');
        $this->get('/pasang')->assertNotFound();
        $this->post('/login', ['email' => 'b@contoh.test', 'password' => 'salah'])->assertSessionHas('salah');
        $this->assertGuest();
        $this->post('/login', ['email' => 'B@contoh.test', 'password' => 'rahasia-456'])->assertRedirect('/');
        $this->post('/akun', ['lama' => 'rahasia-456', 'password' => 'baru-789-x', 'password_confirmation' => 'baru-789-x'])->assertSessionHas('ok');
        $this->get('/')->assertOk();
        $this->post('/logout');
        foreach (range(1, 5) as $_) {
            $this->post('/login', ['email' => 'b@contoh.test', 'password' => 'salah']);
        }
        $this->post('/login', ['email' => 'b@contoh.test', 'password' => 'baru-789-x']);
        $this->assertGuest(); // dibatasi
    }
}
