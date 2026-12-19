<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Process;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProcessPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function view(User $user, Process $model): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function update(User $user, Process $model): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function delete(User $user, Process $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Process $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Process $model): bool
    {
        return false;
    }
}
