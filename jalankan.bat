@echo off
setlocal
cd /d "%~dp0"
set "PHP=php"
if exist "%~dp0php\php.exe" set "PHP=%~dp0php\php.exe"
"%PHP%" -v >nul 2>nul || goto tanpaphp

set "EXT="
for /f "delims=" %%p in ('call "%PHP%" -r "echo dirname(realpath(PHP_BINARY));" 2^>nul') do set "EXT=%%p\ext"
set "OPSI=-d memory_limit=512M -d upload_max_filesize=60M -d post_max_size=64M"
set "TAMBAH="
for %%e in (pdo_sqlite mbstring openssl fileinfo zip) do call :periksa %%e
if defined TAMBAH set OPSI=%OPSI% -d extension_dir="%EXT%"%TAMBAH%

"%PHP%" %OPSI% siapkan.php || goto gagal
echo.
echo Gudang GPA berjalan di http://127.0.0.1:8000
echo Biarkan jendela ini terbuka. Tekan Ctrl+C untuk berhenti.
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://127.0.0.1:8000"
cd public
"%PHP%" %OPSI% -S 127.0.0.1:8000 ..\vendor\laravel\framework\src\Illuminate\Foundation\resources\server.php 2>nul
goto akhir

:periksa
"%PHP%" -r "exit(extension_loaded('%1') ? 0 : 1);" >nul 2>nul || set "TAMBAH=%TAMBAH% -d extension=%1"
exit /b 0

:tanpaphp
echo PHP belum ada. Lihat langkah 1 di BACA-DULU.md.
goto akhir
:gagal
echo.
echo Gagal menyiapkan. Kirim tulisan di atas bila perlu bantuan.
:akhir
pause
