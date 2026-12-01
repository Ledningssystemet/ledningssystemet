<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Employee;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class EmployeePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function view(User $user, Employee $model): bool
    {
       return Modules::active('staff') && (
             $user->hasAnyPermission(['employeemanagement.edit'])
             || ($user->hasAnyPermission(['subordinateemployeemenagement.edit'])
                && array_key_exists($model->id, $user->int_reporting_users()))
          );
    }

    public function create(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function update(User $user, Employee $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function delete(User $user, Employee $model): bool
    {
        return false;
    }

    public function restore(User $user, Employee $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Employee $model): bool
    {
        return false;
    }
}
