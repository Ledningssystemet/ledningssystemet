<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\EmployeeRole;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class EmployeeRolePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function view(User $user, EmployeeRole $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function update(User $user, EmployeeRole $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function delete(User $user, EmployeeRole $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, EmployeeRole $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, EmployeeRole $model): bool
    {
        return false;
    }
}
