<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\SustainabilityMetricLevel;
use Ledningssystemet\Ledningssystemet\Models\User;

class SustainabilityMetricLevelPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, SustainabilityMetricLevel $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, SustainabilityMetricLevel $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, SustainabilityMetricLevel $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, SustainabilityMetricLevel $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, SustainabilityMetricLevel $model): bool
    {
        return false;
    }
}
