<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\RiskLevel;
use Ledningssystemet\Ledningssystemet\Models\User;

class RiskLevelPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit', 'systemadministrator.edit']);
    }

    public function view(User $user, RiskLevel $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit', 'systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, RiskLevel $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, RiskLevel $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, RiskLevel $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, RiskLevel $model): bool
    {
        return false;
    }
}
