<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\SustainabilityMetric;
use Ledningssystemet\Ledningssystemet\Models\User;

class SustainabilityMetricPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, SustainabilityMetric $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, SustainabilityMetric $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, SustainabilityMetric $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, SustainabilityMetric $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, SustainabilityMetric $model): bool
    {
        return false;
    }
}
