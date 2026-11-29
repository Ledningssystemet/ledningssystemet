<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ActivityFlowTemplateItem;
use Ledningssystemet\Ledningssystemet\Models\User;

class ActivityFlowTemplateItemPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ActivityFlowTemplateItem $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ActivityFlowTemplateItem $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ActivityFlowTemplateItem $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ActivityFlowTemplateItem $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ActivityFlowTemplateItem $model): bool
    {
        return false;
    }
}
