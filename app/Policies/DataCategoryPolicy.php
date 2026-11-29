<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\DataCategory;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class DataCategoryPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, DataCategory $model): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, DataCategory $model): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, DataCategory $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, DataCategory $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, DataCategory $model): bool
    {
        return false;
    }
}
