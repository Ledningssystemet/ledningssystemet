<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\AvailabilityClass;
use Ledningssystemet\Ledningssystemet\Models\User;

class AvailabilityClassPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
       return true;
    }

    public function view(User $user, AvailabilityClass $model): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function update(User $user, AvailabilityClass $model): bool
    {
        return $user->hasAnyPermission(['appsettings.edit']);
    }

    public function delete(User $user, AvailabilityClass $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, AvailabilityClass $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, AvailabilityClass $model): bool
    {
        return false;
    }
}
