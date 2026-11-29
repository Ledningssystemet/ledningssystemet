<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\PointNotation;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class PointNotationPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, PointNotation $model): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, PointNotation $model): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, PointNotation $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, PointNotation $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, PointNotation $model): bool
    {
        return false;
    }
}
