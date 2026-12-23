<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Department;
use Ledningssystemet\Ledningssystemet\Models\User;

class DepartmentPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
       return true;
    }

    public function view(User $user, Department $model): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
       return $user->hasPermissionTo('appsettings.edit');
    }

    public function update(User $user, Department $model): bool
    {
       return $user->hasPermissionTo('appsettings.edit');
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
