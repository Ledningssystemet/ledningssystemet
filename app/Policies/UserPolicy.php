<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Models\Risk;

class UserPolicy extends ModelPolicy
{
    public function list(User $user): bool
    {
        if (request()->has('riskowners')) {
            return $user->can('create', Risk::class);
        }

        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function view(User $user, User $model): bool
    {
        return ((int) $user->id === (int) $model->id) || $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return config('ledningssystemet.local_user_management') && $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function update(User $user, User $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function delete(User $user, User $model): bool
    {
        return config('ledningssystemet.local_user_management') && $user->can('update', $model);
    }

    public function restore(User $user, User $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, User $model): bool
    {
        return false;
    }
}
