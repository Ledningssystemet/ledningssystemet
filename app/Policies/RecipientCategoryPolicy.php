<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\RecipientCategory;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class RecipientCategoryPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, RecipientCategory $model): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, RecipientCategory $model): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, RecipientCategory $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, RecipientCategory $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, RecipientCategory $model): bool
    {
        return false;
    }
}
