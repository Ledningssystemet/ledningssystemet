<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Incident;
use Ledningssystemet\Ledningssystemet\Models\User;

class IncidentPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['incidents.read', 'incidents.edit']);
    }

    public function view(User $user, Incident $model): bool
    {
        return $user->hasAnyPermission(['incidents.read', 'incidents.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['incidents.edit']);
    }

    public function update(User $user, Incident $model): bool
    {
        return $user->hasAnyPermission(['incidents.edit']) && !$model->finished_at;
    }

    public function delete(User $user, Incident $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Incident $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Incident $model): bool
    {
        return false;
    }
}
