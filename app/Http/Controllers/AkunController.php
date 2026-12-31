<?php

namespace App\Http\Controllers;

use App\Gudang\Salah;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;

class AkunController extends Controller
{
    public function formMasuk(Request $r)
    {
        return ! User::exists() && self::bolehPasang($r) ? to_route('pasang') : view('login');
    }

    public function masuk(Request $r)
    {
        $d = $r->validate(['email' => 'required|string|max:200', 'password' => 'required|string|max:200']);
        $d['email'] = mb_strtolower($d['email']);
        $kunci = 'login:'.$d['email'].'|'.$r->ip();
        if (RateLimiter::tooManyAttempts($kunci, 5)) {
            throw new Salah('Terlalu banyak percobaan. Coba lagi dalam '.RateLimiter::availableIn($kunci).' detik.');
        }
        if (! Auth::attempt($d)) {
            RateLimiter::hit($kunci);
            throw new Salah('Email atau kata sandi salah.');
        }
        RateLimiter::clear($kunci);
        $r->session()->regenerate();

        return redirect()->intended(route('dashboard'));
    }

    public function keluar(Request $r)
    {
        Auth::logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();

        return to_route('login');
    }

    /** Admin pertama hanya bisa dibuat dari komputer yang menjalankan aplikasi. Di server, pakai "php artisan gudang:admin". */
    private static function bolehPasang(Request $r): bool
    {
        return app()->environment('local', 'testing') && in_array($r->server('REMOTE_ADDR'), ['127.0.0.1', '::1'], true);
    }

    public function formPasang(Request $r)
    {
        abort_if(User::exists() || ! self::bolehPasang($r), 404);

        return view('pasang');
    }

    public function pasang(Request $r)
    {
        abort_if(User::exists() || ! self::bolehPasang($r), 404);
        Auth::login(User::create([...$this->isianAkun($r), 'peran' => 'admin']));
        $r->session()->regenerate();

        return to_route('dashboard');
    }

    private function isianAkun(Request $r): array
    {
        $r->merge(['email' => is_string($r->input('email')) ? mb_strtolower(trim($r->input('email'))) : null]);

        return $r->validate(['name' => 'required|string|max:80', 'email' => ['required', 'email', 'max:190', Rule::unique('users')], 'password' => 'required|string|min:8|max:72']);
    }

    public function akun()
    {
        return view('akun');
    }

    public function gantiSandi(Request $r)
    {
        $d = $r->validate(['lama' => 'required|string', 'password' => 'required|string|min:8|max:72|confirmed']);
        if (! Hash::check($d['lama'], $r->user()->password)) {
            throw new Salah('Kata sandi lama salah.');
        }
        Auth::logoutOtherDevices($d['lama']);
        $r->user()->update(['password' => $d['password']]);
        $r->session()->put('password_hash_web', Auth::hashPasswordForCookie($r->user()->getAuthPassword()));

        return back()->with('ok', 'Kata sandi diganti.');
    }

    public function pengguna()
    {
        return view('pengguna', ['rows' => User::orderBy('name')->get()]);
    }

    public function tambahPengguna(Request $r)
    {
        $d = $r->validate(['peran' => ['required', Rule::in(array_keys(config('gudang.peran')))]]);
        User::create([...$this->isianAkun($r), ...$d]);

        return back()->with('ok', 'Pengguna ditambahkan.');
    }

    public function ubahPengguna(Request $r, User $user)
    {
        $d = $r->validate(['peran' => ['required', Rule::in(array_keys(config('gudang.peran')))], 'password' => 'nullable|string|min:8|max:72']);
        $this->jagaAdmin($user, $d['peran']);
        $user->update(array_filter($d));

        return back()->with('ok', "Akun $user->name diperbarui.");
    }

    public function hapusPengguna(User $user)
    {
        $this->jagaAdmin($user, null);
        DB::table('sessions')->where('user_id', $user->id)->delete();
        $user->delete();

        return back()->with('ok', "Akun $user->name dihapus. Catatan yang pernah dibuatnya tetap ada.");
    }

    private function jagaAdmin(User $user, ?string $peran): void
    {
        if ($user->admin() && $peran !== 'admin' && User::where('peran', 'admin')->count() === 1) {
            throw new Salah('Harus ada minimal satu admin.');
        }
    }
}
