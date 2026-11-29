<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Department;
use Ledningssystemet\Ledningssystemet\Models\User;

class DepartmentPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit', 'systemadministrator.edit']);
    }

    public function view(User $user, Department $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit', 'systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit', 'systemadministrator.edit']);
    }

    public function update(User $user, Department $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit', 'systemadministrator.edit']);
    }

    public function delete(User $user, Department $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Department $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Department $model): bool
    {
        return false;
    }
}
