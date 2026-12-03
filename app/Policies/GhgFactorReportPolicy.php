<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\GhgFactorReport;
use Ledningssystemet\Ledningssystemet\Models\User;

class GhgFactorReportPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['ghg.read', 'ghg.edit']);
    }

    public function view(User $user, GhgFactorReport $model): bool
    {
        return $user->hasAnyPermission(['ghg.read', 'ghg.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['ghg.edit']);
    }

    public function update(User $user, GhgFactorReport $model): bool
    {
        return $user->hasAnyPermission(['ghg.edit']);
    }

    public function delete(User $user, GhgFactorReport $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, GhgFactorReport $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, GhgFactorReport $model): bool
    {
        return false;
    }
}
