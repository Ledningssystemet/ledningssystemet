<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\RiskLevel;
use Ledningssystemet\Ledningssystemet\Models\User;

class RiskLevelPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
       return true;
    }

    public function view(User $user, RiskLevel $model): bool
    {
       return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function update(User $user, RiskLevel $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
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
