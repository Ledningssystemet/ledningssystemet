<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Customer;
use Ledningssystemet\Ledningssystemet\Models\User;

class CustomerPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['customers.read', 'customers.edit']);
    }

    public function view(User $user, Customer $model): bool
    {
        return $user->hasAnyPermission(['customers.read', 'customers.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['customers.edit']);
    }

    public function update(User $user, Customer $model): bool
    {
        return $user->hasAnyPermission(['customers.edit']);
    }

    public function delete(User $user, Customer $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Customer $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Customer $model): bool
    {
        return false;
    }
}
