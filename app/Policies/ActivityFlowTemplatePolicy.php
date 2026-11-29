<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ActivityFlowTemplate;
use Ledningssystemet\Ledningssystemet\Models\User;

class ActivityFlowTemplatePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, ActivityFlowTemplate $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ActivityFlowTemplate $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ActivityFlowTemplate $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ActivityFlowTemplate $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ActivityFlowTemplate $model): bool
    {
        return false;
    }
}
