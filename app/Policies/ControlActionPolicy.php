<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ControlAction;
use Ledningssystemet\Ledningssystemet\Models\User;

class ControlActionPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, ControlAction $model): bool
    {
        return ($model->responsible_id == $user->id) || $user->hasAnyPermission(['allcontrolactions.read']);
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ControlAction $model): bool
    {
        return $model->responsible_id == $user->id;
    }

    public function delete(User $user, ControlAction $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ControlAction $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ControlAction $model): bool
    {
        return false;
    }
}
