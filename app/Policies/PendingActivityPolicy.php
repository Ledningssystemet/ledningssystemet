<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\PendingActivity;
use Ledningssystemet\Ledningssystemet\Models\User;

class PendingActivityPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return false;
    }

    public function view(User $user, PendingActivity $model): bool
    {
        return false;
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, PendingActivity $model): bool
    {
        return false;
    }

    public function delete(User $user, PendingActivity $model): bool
    {
        return false;
    }

    public function restore(User $user, PendingActivity $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, PendingActivity $model): bool
    {
        return false;
    }
}
