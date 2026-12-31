<?php

/** Menyiapkan aplikasi di komputer sendiri. Aman dijalankan berulang kali. */
$kurang = array_filter(['pdo_sqlite', 'mbstring', 'openssl', 'fileinfo', 'zip', 'dom', 'xmlreader', 'tokenizer', 'session'], fn ($e) => ! extension_loaded($e));
if (PHP_VERSION_ID < 80300 || $kurang) {
    fwrite(STDERR, PHP_VERSION_ID < 80300 ? 'PHP '.PHP_VERSION." terlalu lama. Perlu PHP 8.3 atau lebih baru.\n" : 'Ekstensi PHP belum aktif: '.implode(', ', $kurang)."\n");
    exit(1);
}

$env = __DIR__.'/.env';
if (! is_file($env)) {
    copy(__DIR__.'/.env.example', $env);
}
$isi = file_get_contents($env);
if (preg_match('/^APP_KEY=\s*$/m', $isi)) {
    file_put_contents($env, preg_replace('/^APP_KEY=\s*$/m', 'APP_KEY=base64:'.base64_encode(random_bytes(32)), $isi, 1));
}
foreach (['app/public', 'framework/cache/data', 'framework/sessions', 'framework/views', 'logs'] as $f) {
    is_dir(__DIR__."/storage/$f") || mkdir(__DIR__."/storage/$f", 0775, true);
}
is_dir(__DIR__.'/bootstrap/cache') || mkdir(__DIR__.'/bootstrap/cache', 0775, true);

require __DIR__.'/vendor/autoload.php';
$app = require __DIR__.'/bootstrap/app.php';
$k = $app->make(Illuminate\Contracts\Console\Kernel::class);
$k->bootstrap();
$layar = new Symfony\Component\Console\Output\ConsoleOutput;
if (config('database.default') === 'sqlite' && ! is_file($db = config('database.connections.sqlite.database'))) {
    touch($db);
}
exit($k->call('migrate', ['--force' => true]) ?: $k->call('gudang:impor', ['--jika-kosong' => true], $layar));
