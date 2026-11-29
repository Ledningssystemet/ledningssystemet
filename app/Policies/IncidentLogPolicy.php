<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\IncidentLog;
use Ledningssystemet\Ledningssystemet\Models\User;

class IncidentLogPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['incidents.read', 'incidents.edit']);
    }

    public function view(User $user, IncidentLog $model): bool
    {
        return $user->hasAnyPermission(['incidents.read', 'incidents.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['incidents.edit']);
    }

    public function update(User $user, IncidentLog $model): bool
    {
        return $user->hasAnyPermission(['incidents.edit']);
    }

    public function delete(User $user, IncidentLog $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, IncidentLog $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, IncidentLog $model): bool
    {
        return false;
    }
}
