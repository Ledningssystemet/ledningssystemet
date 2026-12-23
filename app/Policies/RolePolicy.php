<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Role;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class RolePolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['appsettings.edit', 'systemadministrator.edit']);
    }

    public function view(User $user, Role $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['appsettings.edit', 'systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['appsettings.edit']);
    }

    public function update(User $user, Role $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['appsettings.edit']);
    }

    public function delete(User $user, Role $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['appsettings.edit']);
    }

    public function restore(User $user, Role $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Role $model): bool
    {
        return false;
    }
}
