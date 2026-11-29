<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\AccessGroup;
use Ledningssystemet\Ledningssystemet\Models\User;

class AccessGroupPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function view(User $user, AccessGroup $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function update(User $user, AccessGroup $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function delete(User $user, AccessGroup $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, AccessGroup $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, AccessGroup $model): bool
    {
        return false;
    }
}
