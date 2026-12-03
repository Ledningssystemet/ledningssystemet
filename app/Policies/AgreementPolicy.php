<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Agreement;
use Ledningssystemet\Ledningssystemet\Models\User;

class AgreementPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['agreements.read', 'agreements.edit']);
    }

    public function view(User $user, Agreement $model): bool
    {
        return $user->hasAnyPermission(['agreements.read', 'agreements.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['agreements.edit']);
    }

    public function update(User $user, Agreement $model): bool
    {
        return $user->hasAnyPermission(['agreements.edit']);
    }

    public function delete(User $user, Agreement $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Agreement $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Agreement $model): bool
    {
        return false;
    }
}
