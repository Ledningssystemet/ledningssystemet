<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ConfidentialityGround;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class ConfidentialityGroundPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ConfidentialityGround $model): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ConfidentialityGround $model): bool
    {
        return Modules::active('archival') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ConfidentialityGround $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ConfidentialityGround $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ConfidentialityGround $model): bool
    {
        return false;
    }
}
