<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\TrustedDevice;
use Ledningssystemet\Ledningssystemet\Models\User;

class TrustedDevicePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return false;
    }

    public function view(User $user, TrustedDevice $model): bool
    {
        return false;
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, TrustedDevice $model): bool
    {
        return false;
    }

    public function delete(User $user, TrustedDevice $model): bool
    {
        return false;
    }

    public function restore(User $user, TrustedDevice $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, TrustedDevice $model): bool
    {
        return false;
    }
}
