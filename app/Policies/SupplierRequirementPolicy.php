<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\SupplierRequirement;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class SupplierRequirementPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['managementtools.edit', 'suppliers.read', 'suppliers.edit']);
    }

    public function view(User $user, SupplierRequirement $model): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['managementtools.edit', 'suppliers.read', 'suppliers.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, SupplierRequirement $model): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['managementtools.edit', 'suppliers.edit']);
    }

    public function delete(User $user, SupplierRequirement $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, SupplierRequirement $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, SupplierRequirement $model): bool
    {
        return false;
    }
}
