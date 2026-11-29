<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProjectType;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProjectTypePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ProjectType $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ProjectType $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ProjectType $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProjectType $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProjectType $model): bool
    {
        return false;
    }
}
