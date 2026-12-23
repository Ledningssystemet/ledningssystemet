<?php

namespace Ledningssystemet\Ledningssystemet\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Actions\DisableTwoFactorAuthentication;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Events\TwoFactorAuthenticationConfirmed;
use Laravel\Fortify\Events\TwoFactorAuthenticationEnabled;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\RecoveryCode;
use Ledningssystemet\Ledningssystemet\Models\User;

class MfaSettings
{
    public function handle(User $user, Request $request)
    {
        $guard = Auth::guard(config('fortify.guard', 'web'));
        abort_unless($request->hasSession() && $guard->check() && (int) $guard->id() === (int) $user->id, 403);
        abort_unless(config('ledningssystemet.mfa_enabled'), 404);

        if ($request->isMethod('GET')) {
            return $this->response([
                'status' => $user->mfa_status,
                'requires_code' => $user->hasEnabledTwoFactorAuthentication(),
                'enforced' => (bool) config('ledningssystemet.mfa_enforced'),
                'devices' => $user->trustedDevices()->orderByDesc('last_used_at')
                    ->get(['id', 'device_name', 'ip_address', 'last_used_at', 'expires_at', 'created_at']),
            ]);
        }

        abort_unless($request->isMethod('POST'), 405);
        $input = $request->validate([
            'operation' => 'required|in:begin,confirm,disable',
            'code' => 'nullable|string|max:255',
            'recovery_code' => 'nullable|string|max:255',
            'setup_token' => 'nullable|string|max:10000',
        ]);
        self::limitAttempts($user);

        return match ($input['operation']) {
            'begin' => $this->begin($user, $input),
            'confirm' => $this->confirm($user, $input),
            'disable' => $this->disable($user, $input),
        };
    }

    private function begin(User $user, array $input)
    {
        return DB::transaction(function () use ($user, $input) {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($user->hasEnabledTwoFactorAuthentication()) {
                $this->verifyExisting($user, $input);
            }

            $secret = app(TwoFactorAuthenticationProvider::class)->generateSecretKey();
            $codes = collect(range(1, 8))->map(fn () => RecoveryCode::generate())->all();
            $encryptedSecret = Fortify::currentEncrypter()->encrypt($secret);
            $pending = [
                'user_id' => $user->id,
                'fingerprint' => $this->fingerprint($user),
                'expires' => now()->addMinutes(10)->timestamp,
                'secret' => $encryptedSecret,
                'codes' => $codes,
            ];
            $qrUser = clone $user;
            $qrUser->two_factor_secret = $encryptedSecret;

            return $this->response([
                'setup_token' => Crypt::encryptString(json_encode($pending, JSON_THROW_ON_ERROR)),
                'svg' => $qrUser->twoFactorQrCodeSvg(),
                'recovery_codes' => $codes,
            ]);
        });
    }

    private function confirm(User $user, array $input)
    {
        $token = $input['setup_token'] ?? '';
        try {
            $pending = json_decode(Crypt::decryptString($token), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Illuminate\Contracts\Encryption\DecryptException|\JsonException $exception) {
            throw ValidationException::withMessages(['setup_token' => __('MFA setup has expired. Start again.')]);
        }

        return DB::transaction(function () use ($user, $input, $pending) {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            if (!is_array($pending) || (int) ($pending['user_id'] ?? 0) !== (int) $user->id
                || ($pending['expires'] ?? 0) < now()->timestamp
                || !hash_equals($this->fingerprint($user), (string) ($pending['fingerprint'] ?? ''))) {
                throw ValidationException::withMessages(['setup_token' => __('MFA setup has expired. Start again.')]);
            }

            $secret = Fortify::currentEncrypter()->decrypt($pending['secret']);
            if (empty($input['code']) || !app(TwoFactorAuthenticationProvider::class)->verify($secret, $input['code'])) {
                throw ValidationException::withMessages(['code' => __('The provided two factor authentication code was invalid.')]);
            }

            $user->forceFill([
                'two_factor_secret' => $pending['secret'],
                'two_factor_recovery_codes' => Fortify::currentEncrypter()->encrypt(json_encode($pending['codes'], JSON_THROW_ON_ERROR)),
                'two_factor_confirmed_at' => now(),
            ])->save();
            $user->trustedDevices()->delete();
            DB::afterCommit(function () use ($user) {
                TwoFactorAuthenticationEnabled::dispatch($user);
                TwoFactorAuthenticationConfirmed::dispatch($user);
            });

            return $this->response(['status' => $user->mfa_status]);
        });
    }

    private function disable(User $user, array $input)
    {
        abort_if(config('ledningssystemet.mfa_enforced'), 403);

        return DB::transaction(function () use ($user, $input) {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($user->hasEnabledTwoFactorAuthentication()) {
                $this->verifyExisting($user, $input);
            }
            app(DisableTwoFactorAuthentication::class)($user);
            $user->trustedDevices()->delete();

            return $this->response(['status' => $user->mfa_status]);
        });
    }

    private function verifyExisting(User $user, array $input): void
    {
        $code = $input['code'] ?? '';
        if ($code !== '' && app(TwoFactorAuthenticationProvider::class)->verify(
            Fortify::currentEncrypter()->decrypt($user->two_factor_secret), $code
        )) {
            return;
        }

        $recoveryCode = $input['recovery_code'] ?? '';
        foreach ($user->recoveryCodes() as $candidate) {
            if ($recoveryCode !== '' && hash_equals($candidate, $recoveryCode)) {
                $user->replaceRecoveryCode($candidate);
                return;
            }
        }

        throw ValidationException::withMessages(['code' => __('The provided two factor authentication code was invalid.')]);
    }

    public static function limitAttempts(User $user): void
    {
        $key = 'mfa-settings:'.$user->getKey();
        abort_if(RateLimiter::tooManyAttempts($key, 5), 429, __('Too many attempts. Please try again later.'));
        RateLimiter::hit($key, 60);
    }

    private function fingerprint(User $user): string
    {
        return hash('sha256', ($user->two_factor_secret ?? '').'|'.($user->two_factor_confirmed_at?->toJSON() ?? ''));
    }

    private function response(array $data)
    {
        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
