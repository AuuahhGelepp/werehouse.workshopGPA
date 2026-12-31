<?php

/** 1234.5 menjadi "1.234,5". */
function angka(mixed $v, int $desimal = 3): string
{
    $s = number_format((float) $v, $desimal, ',', '.');

    return $desimal ? rtrim(rtrim($s, '0'), ',') : $s;
}

/** Angka untuk diisikan kembali ke formulir. */
function angka_isian(mixed $v): string
{
    return $v === null ? '' : str_replace('.', ',', (string) (float) $v);
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function tanggal(?string $s): string
{
    return $s ? (int) substr($s, 8, 2).' '.BULAN[(int) substr($s, 5, 2) - 1].' '.substr($s, 0, 4) : '-';
}
