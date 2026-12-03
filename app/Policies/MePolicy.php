<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Me;
use Ledningssystemet\Ledningssystemet\Models\User;

class MePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Me $model): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, Me $model): bool
    {
        return false;
    }

    public function delete(User $user, Me $model): bool
    {
        return false;
    }

    public function restore(User $user, Me $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Me $model): bool
    {
        return false;
    }
}
