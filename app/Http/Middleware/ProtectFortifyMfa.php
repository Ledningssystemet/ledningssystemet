<?php

namespace Ledningssystemet\Ledningssystemet\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Ledningssystemet\Ledningssystemet\Support\MfaSettings;

class ProtectFortifyMfa
{
    public function handle(Request $request, Closure $next)
    {
        if (!$request->routeIs(
            'two-factor.enable', 'two-factor.confirm', 'two-factor.disable',
            'two-factor.qr-code', 'two-factor.secret-key', 'two-factor.recovery-codes',
            'two-factor.regenerate-recovery-codes'
        )) {
            return $next($request);
        }

        abort_unless(config('ledningssystemet.mfa_enabled'), 404);
        abort_if($request->session()->has('impersonator_id'), 403);
        $user = $request->user();
        if (!$user) {
            return $next($request);
        }

        if ($request->routeIs('two-factor.disable') && config('ledningssystemet.mfa_enforced')) {
            abort(403);
        }
        if ($user->hasEnabledTwoFactorAuthentication() && (
            $request->routeIs('two-factor.disable', 'two-factor.confirm', 'two-factor.qr-code',
                'two-factor.secret-key', 'two-factor.recovery-codes', 'two-factor.regenerate-recovery-codes')
            || ($request->routeIs('two-factor.enable') && $request->boolean('force'))
        )) {
            abort(403);
        }
        if ($request->routeIs('two-factor.confirm')) {
            MfaSettings::limitAttempts($user);
        }

        $response = $next($request);
        $response->headers->set('Cache-Control', 'no-store');

        return $response;
    }
}
