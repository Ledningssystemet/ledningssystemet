<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Site;
use Ledningssystemet\Ledningssystemet\Models\User;

class SitePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function view(User $user, Site $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function update(User $user, Site $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function delete(User $user, Site $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Site $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Site $model): bool
    {
        return false;
    }
}
