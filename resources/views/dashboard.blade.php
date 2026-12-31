@extends('dasar')
@section('judul', 'Dashboard')
@section('isi')
@php
    $persen = $total ?: 1;
    $sampai = $dataSampai ?? \Illuminate\Support\Facades\DB::table('transaksi')->where('batal', false)->max('tanggal');
    $warna = ['aman' => '#16a34a', 'order' => '#f59e0b', 'habis' => '#dc2626', 'minus' => '#475569'];
@endphp
<h1 class="sr">Dashboard Gudang</h1>
<section class="kpi">
@foreach ([['biru', 'kotak', 'Total Item', $total, null], ['hijau', 'ok', 'Stok Aman', $status['aman'] ?? 0, 'aman'], ['oranye', 'jam', 'Perlu Order', $status['order'] ?? 0, 'order'], ['merah', 'cek', 'Habis', $status['habis'] ?? 0, 'habis']] as [$w, $n, $judul, $nilai, $s])
  <a class="{{ $w }}" href="{{ route('stok', array_filter(['status' => $s])) }}"><span><x-ikon :n="$n"/></span><div>{{ $judul }}<strong>{{ angka($nilai) }}</strong>@if ($s)<em>{{ angka($nilai / $persen * 100, 1) }}%</em>@endif</div></a>
@endforeach
</section>
<section class="angka">
  <a href="{{ route('bppb', ['dari' => $kini->b.'-01']) }}"><small>Barang keluar {{ $kini->nama }}</small><strong>{{ angka($kini->keluar) }}</strong>transaksi s.d. {{ tanggal($sampai) }}</a>
  <a href="{{ route('masuk', ['dari' => $kini->b.'-01']) }}"><small>Barang masuk {{ $kini->nama }}</small><strong>{{ angka($kini->masuk) }}</strong>transaksi s.d. {{ tanggal($sampai) }}</a>
  <div><small>Belum keluar sejak {{ $bulan[0]->nama }}</small><strong>{{ angka($diam) }}</strong>item masih ada stok</div>
  <a href="{{ route('cek') }}"><small>Perlu dicek</small><strong class="m">{{ angka($beda + ($status['minus'] ?? 0)) }}</strong>{{ angka($beda) }} beda dengan Excel, {{ $status['minus'] ?? 0 }} minus</a>
</section>
<section class="grid tiga">
  <div class="kartu"><h2>Transaksi per bulan</h2>
    <p class="legenda"><i style="background:#1d6ff2"></i>Masuk <i style="background:#e8710a"></i>Keluar</p>
    @php($maks = max(1, $bulan->max('masuk'), $bulan->max('keluar')))
    <div class="batang">@foreach ($bulan as $b)<div title="{{ $b->nama }}: {{ angka($b->masuk) }} masuk, {{ angka($b->keluar) }} keluar"><div class="pasang"><i style="height:{{ $b->masuk / $maks * 100 }}%;background:#1d6ff2"><span>{{ angka($b->masuk) }}</span></i><i style="height:{{ $b->keluar / $maks * 100 }}%;background:#e8710a"><span>{{ angka($b->keluar) }}</span></i></div>{{ $b->nama }}</div>@endforeach</div>
    <p class="ket">Stok opname awal tidak dihitung sebagai barang masuk. {{ $kini->nama }} baru sampai tanggal {{ (int) substr($sampai, 8) }}.</p>
  </div>
  <div class="kartu"><h2>Status stok</h2>
    <div class="donat"><svg viewBox="0 0 120 120" role="img" aria-label="Status stok seluruh item">@php($o = 0)
@foreach ($warna as $k => $w)@php($v = ($status[$k] ?? 0) / $persen * 100)
@if ($v)<circle r="46" cx="60" cy="60" pathLength="100" stroke="{{ $w }}" stroke-dasharray="{{ max($v - 0.6, 0.3) }} 100" stroke-dashoffset="{{ -$o }}"><title>{{ config('gudang.status')[$k] }}: {{ angka($status[$k]) }}</title></circle>@endif
@php($o += $v)
@endforeach
<text x="60" y="62">{{ angka($total) }}</text><text x="60" y="76" class="k">item</text></svg>
    <ul>@foreach (config('gudang.status') as $k => $l)<li><a href="{{ route('stok', ['status' => $k]) }}"><i class="t {{ $k }}"></i>{{ $l }}</a><b>{{ angka($status[$k] ?? 0) }}</b></li>@endforeach</ul></div>
    <p class="ket">{{ angka($tanpaMin) }} item berstok belum punya stok minimum, jadi selalu terbaca Aman. {{ angka($tanpaGerak) }} item Habis belum punya transaksi sama sekali.</p>
  </div>
  <div class="kartu"><h2>Perlu order per kelas</h2>
    <div class="datar">@forelse ($kelas as $k)<a href="{{ route('stok', ['status' => 'order', 'kelas' => $k->kelas]) }}"><span>{{ mb_convert_case($k->kelas, MB_CASE_TITLE) }}</span><i><b style="width:{{ $k->n / $kelas[0]->n * 100 }}%"></b></i>{{ $k->n }}</a>@empty<p>Tidak ada.</p>@endforelse</div>
  </div>
</section>
<section class="grid dua">
  <div class="kartu tabel"><h2>Di bawah stok minimum <a href="{{ route('stok', ['status' => 'order']) }}">Lihat semua</a></h2>
    <table><thead><tr><th>Barang</th><th class="k">Stok</th><th class="k">Min</th><th>Status</th></tr></thead><tbody>
    @foreach ($order as $r)<tr><td><a href="{{ route('stok.show', $r->id) }}">{{ $r->nama }}</a>@if ($r->kritis) <span class="lencana minus">Kritis</span>@endif</td><td class="k">{{ angka($r->akhir) }}</td><td class="k">{{ angka($r->min) }}</td><td><x-lencana :s="$r->status"/></td></tr>@endforeach
    </tbody></table></div>
  <div class="kartu tabel"><h2>Barang keluar terbaru <a href="{{ route('bppb') }}">Lihat semua</a></h2>
    <table><thead><tr><th>Tanggal</th><th>Barang</th><th class="k">Qty</th><th>No dokumen</th></tr></thead><tbody>
    @foreach ($baru as $r)<tr><td class="s">{{ tanggal($r->tanggal) }}</td><td><a href="{{ route('stok.show', $r->barang_id) }}">{{ $r->nama }}</a></td><td class="k">{{ angka($r->qty) }} {{ $r->satuan }}</td><td class="mono">{{ $r->no_dok ?: '-' }}</td></tr>@endforeach
    </tbody></table></div>
</section>
@endsection
