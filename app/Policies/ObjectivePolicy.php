<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Objective;
use Ledningssystemet\Ledningssystemet\Models\User;

class ObjectivePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['objectives.read', 'objectives.edit']);
    }

    public function view(User $user, Objective $model): bool
    {
        return $user->hasAnyPermission(['objectives.read', 'objectives.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['objectives.edit']);
    }

    public function update(User $user, Objective $model): bool
    {
        return $model->archived_at === null && $user->hasAnyPermission(['objectives.edit']);
    }

    public function delete(User $user, Objective $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Objective $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Objective $model): bool
    {
        return false;
    }
}
