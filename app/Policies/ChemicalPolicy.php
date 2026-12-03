<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Chemical;
use Ledningssystemet\Ledningssystemet\Models\User;

class ChemicalPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['chemicalregister.read', 'chemicalregister.edit']);
    }

    public function view(User $user, Chemical $model): bool
    {
        return $user->hasAnyPermission(['chemicalregister.read', 'chemicalregister.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['chemicalregister.edit']);
    }

    public function update(User $user, Chemical $model): bool
    {
        return $user->hasAnyPermission(['chemicalregister.edit']);
    }

    public function delete(User $user, Chemical $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Chemical $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Chemical $model): bool
    {
        return false;
    }
}
