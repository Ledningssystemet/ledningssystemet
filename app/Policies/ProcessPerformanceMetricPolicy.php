<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProcessPerformanceMetric;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProcessPerformanceMetricPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processmetrics.read', 'processmetrics.edit']);
    }

    public function view(User $user, ProcessPerformanceMetric $model): bool
    {
        return $user->hasAnyPermission(['processmetrics.read', 'processmetrics.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['processmetrics.edit']);
    }

    public function update(User $user, ProcessPerformanceMetric $model): bool
    {
        return $user->hasAnyPermission(['processmetrics.edit']);
    }

    public function delete(User $user, ProcessPerformanceMetric $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProcessPerformanceMetric $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProcessPerformanceMetric $model): bool
    {
        return false;
    }
}
