<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ObjectiveProcessPerformanceMetric;
use Ledningssystemet\Ledningssystemet\Models\User;

class ObjectiveProcessPerformanceMetricPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['objectives.read', 'objectives.edit']);
    }

    public function view(User $user, ObjectiveProcessPerformanceMetric $model): bool
    {
        return $user->hasAnyPermission(['objectives.read', 'objectives.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['objectives.edit']);
    }

    public function update(User $user, ObjectiveProcessPerformanceMetric $model): bool
    {
        return $user->hasAnyPermission(['objectives.edit']);
    }

    public function delete(User $user, ObjectiveProcessPerformanceMetric $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ObjectiveProcessPerformanceMetric $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ObjectiveProcessPerformanceMetric $model): bool
    {
        return false;
    }
}
