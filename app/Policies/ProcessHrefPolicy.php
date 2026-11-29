<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProcessHref;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProcessHrefPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function view(User $user, ProcessHref $model): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function update(User $user, ProcessHref $model): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function delete(User $user, ProcessHref $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProcessHref $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProcessHref $model): bool
    {
        return false;
    }
}
