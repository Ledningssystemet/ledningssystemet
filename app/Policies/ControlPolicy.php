<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Control;
use Ledningssystemet\Ledningssystemet\Models\User;

class ControlPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['controls.read', 'controls.edit', 'projects.edit']);
    }

    public function view(User $user, Control $model): bool
    {
        return $user->hasAnyPermission(['controls.read', 'controls.edit', 'projects.edit']) || ($model->responsible_user_id === $user->id);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['controls.edit']);
    }

    public function update(User $user, Control $model): bool
    {
        return $user->hasAnyPermission(['controls.edit']) || ($model->responsible_user_id === $user->id);
    }

    public function delete(User $user, Control $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Control $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Control $model): bool
    {
        return false;
    }
}
