<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Asset;
use Ledningssystemet\Ledningssystemet\Models\User;

class AssetPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function view(User $user, Asset $model): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function update(User $user, Asset $model): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function delete(User $user, Asset $model): bool
    {
        return $user->can('update', $model) && ! $model->int_processes()->count();
    }

    public function restore(User $user, Asset $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Asset $model): bool
    {
        return false;
    }
}
