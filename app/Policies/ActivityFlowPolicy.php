<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ActivityFlow;
use Ledningssystemet\Ledningssystemet\Models\User;

class ActivityFlowPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, ActivityFlow $model): bool
    {
        return $model->responsible_user_id == $user->id || $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ActivityFlow $model): bool
    {
        return $model->responsible_user_id == $user->id || $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ActivityFlow $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ActivityFlow $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ActivityFlow $model): bool
    {
        return false;
    }
}
