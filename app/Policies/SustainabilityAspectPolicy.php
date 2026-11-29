<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\SustainabilityAspect;
use Ledningssystemet\Ledningssystemet\Models\User;

class SustainabilityAspectPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, SustainabilityAspect $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, SustainabilityAspect $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, SustainabilityAspect $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, SustainabilityAspect $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, SustainabilityAspect $model): bool
    {
        return false;
    }
}
