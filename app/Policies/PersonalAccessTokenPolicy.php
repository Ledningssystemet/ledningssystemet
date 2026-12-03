<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\PersonalAccessToken;
use Ledningssystemet\Ledningssystemet\Models\User;

class PersonalAccessTokenPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function view(User $user, PersonalAccessToken $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function update(User $user, PersonalAccessToken $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function delete(User $user, PersonalAccessToken $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, PersonalAccessToken $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, PersonalAccessToken $model): bool
    {
        return false;
    }
}
