<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\SubjectCategory;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class SubjectCategoryPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, SubjectCategory $model): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, SubjectCategory $model): bool
    {
        return Modules::active('gdpr') && $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, SubjectCategory $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, SubjectCategory $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, SubjectCategory $model): bool
    {
        return false;
    }
}
