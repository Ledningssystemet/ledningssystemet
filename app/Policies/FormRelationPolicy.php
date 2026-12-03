<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\FormRelation;
use Ledningssystemet\Ledningssystemet\Models\User;

class FormRelationPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['forms.edit']);
    }

    public function view(User $user, FormRelation $model): bool
    {
        return $user->hasAnyPermission(['forms.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['forms.edit']);
    }

    public function update(User $user, FormRelation $model): bool
    {
        return $user->hasAnyPermission(['forms.edit']);
    }

    public function delete(User $user, FormRelation $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, FormRelation $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, FormRelation $model): bool
    {
        return false;
    }
}
