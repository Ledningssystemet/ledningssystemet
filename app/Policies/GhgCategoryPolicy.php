<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\GhgCategory;
use Ledningssystemet\Ledningssystemet\Models\User;

class GhgCategoryPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit', 'ghg.read', 'ghg.edit']);
    }

    public function view(User $user, GhgCategory $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit', 'ghg.read', 'ghg.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function update(User $user, GhgCategory $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function delete(User $user, GhgCategory $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, GhgCategory $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, GhgCategory $model): bool
    {
        return false;
    }
}
