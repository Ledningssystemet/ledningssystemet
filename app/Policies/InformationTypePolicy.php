<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\InformationType;
use Ledningssystemet\Ledningssystemet\Models\User;

class InformationTypePolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function view(User $user, InformationType $model): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function update(User $user, InformationType $model): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function delete(User $user, InformationType $model): bool
    {
        return $user->can('update', $model) && ! count($model->int_processes());
    }

    public function restore(User $user, InformationType $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, InformationType $model): bool
    {
        return false;
    }
}
