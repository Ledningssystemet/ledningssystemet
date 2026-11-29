<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ConsequenceLevel;
use Ledningssystemet\Ledningssystemet\Models\User;

class ConsequenceLevelPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ConsequenceLevel $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ConsequenceLevel $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ConsequenceLevel $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ConsequenceLevel $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ConsequenceLevel $model): bool
    {
        return false;
    }
}
