<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\RoleCompetence;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class RoleCompetencePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function view(User $user, RoleCompetence $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function update(User $user, RoleCompetence $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function delete(User $user, RoleCompetence $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, RoleCompetence $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, RoleCompetence $model): bool
    {
        return false;
    }
}
