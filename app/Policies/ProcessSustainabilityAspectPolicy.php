<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProcessSustainabilityAspect;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProcessSustainabilityAspectPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['sustainabilityaspects.read', 'sustainabilityaspects.edit']);
    }

    public function view(User $user, ProcessSustainabilityAspect $model): bool
    {
        return $user->hasAnyPermission(['sustainabilityaspects.read', 'sustainabilityaspects.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['sustainabilityaspects.edit']);
    }

    public function update(User $user, ProcessSustainabilityAspect $model): bool
    {
        return $user->hasAnyPermission(['sustainabilityaspects.edit']);
    }

    public function delete(User $user, ProcessSustainabilityAspect $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProcessSustainabilityAspect $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProcessSustainabilityAspect $model): bool
    {
        return false;
    }
}
