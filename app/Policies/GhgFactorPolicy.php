<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\GhgFactor;
use Ledningssystemet\Ledningssystemet\Models\User;

class GhgFactorPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['ghg.read', 'ghg.edit']);
    }

    public function view(User $user, GhgFactor $model): bool
    {
        return $user->hasAnyPermission(['ghg.read', 'ghg.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['ghg.edit']);
    }

    public function update(User $user, GhgFactor $model): bool
    {
        return $user->hasAnyPermission(['ghg.edit']);
    }

    public function delete(User $user, GhgFactor $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, GhgFactor $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, GhgFactor $model): bool
    {
        return false;
    }
}
