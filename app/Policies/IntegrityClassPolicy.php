<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\IntegrityClass;
use Ledningssystemet\Ledningssystemet\Models\User;

class IntegrityClassPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
       return true;
    }

    public function view(User $user, IntegrityClass $model): bool
    {
       return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function update(User $user, IntegrityClass $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function delete(User $user, IntegrityClass $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, IntegrityClass $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, IntegrityClass $model): bool
    {
        return false;
    }
}
