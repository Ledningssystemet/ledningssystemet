<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProjectTypeRiskTemplate;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProjectTypeRiskTemplatePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ProjectTypeRiskTemplate $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ProjectTypeRiskTemplate $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ProjectTypeRiskTemplate $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProjectTypeRiskTemplate $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProjectTypeRiskTemplate $model): bool
    {
        return false;
    }
}
