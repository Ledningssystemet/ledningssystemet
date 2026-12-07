<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\CustomProperty;
use Ledningssystemet\Ledningssystemet\Models\User;

class CustomPropertyPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit', 'systemadministrator.edit']);
    }

    public function view(User $user, CustomProperty $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit', 'systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function update(User $user, CustomProperty $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function delete(User $user, CustomProperty $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function restore(User $user, CustomProperty $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, CustomProperty $model): bool
    {
        return false;
    }
}
