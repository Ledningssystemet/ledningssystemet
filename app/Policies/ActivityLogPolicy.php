<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ActivityLog;
use Ledningssystemet\Ledningssystemet\Models\User;

class ActivityLogPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, ActivityLog $model): bool
    {
        return $user->can('view', self::resolveObject($model));
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, ActivityLog $model): bool
    {
        return false;
    }

    public function delete(User $user, ActivityLog $model): bool
    {
        return false;
    }

    public function restore(User $user, ActivityLog $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ActivityLog $model): bool
    {
        return false;
    }
}
