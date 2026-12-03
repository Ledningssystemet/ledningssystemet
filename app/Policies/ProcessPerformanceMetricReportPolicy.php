<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProcessPerformanceMetricReport;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProcessPerformanceMetricReportPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processmetrics.read', 'processmetrics.edit']);
    }

    public function view(User $user, ProcessPerformanceMetricReport $model): bool
    {
        return $user->hasAnyPermission(['processmetrics.read', 'processmetrics.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['processmetrics.edit']);
    }

    public function update(User $user, ProcessPerformanceMetricReport $model): bool
    {
        return $user->hasAnyPermission(['processmetrics.edit']);
    }

    public function delete(User $user, ProcessPerformanceMetricReport $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProcessPerformanceMetricReport $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProcessPerformanceMetricReport $model): bool
    {
        return false;
    }
}
