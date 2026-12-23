<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Supplier;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class SupplierPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['suppliers.read', 'suppliers.edit']);
    }

    public function view(User $user, Supplier $model): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['suppliers.read', 'suppliers.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['suppliers.edit']);
    }

    public function update(User $user, Supplier $model): bool
    {
        return Modules::active('supplier') && $user->hasAnyPermission(['suppliers.edit']);
    }

    public function delete(User $user, Supplier $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Supplier $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Supplier $model): bool
    {
        return false;
    }
}
