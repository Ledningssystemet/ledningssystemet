<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ConfidentialityClass;
use Ledningssystemet\Ledningssystemet\Models\User;

class ConfidentialityClassPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ConfidentialityClass $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ConfidentialityClass $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ConfidentialityClass $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ConfidentialityClass $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ConfidentialityClass $model): bool
    {
        return false;
    }
}
