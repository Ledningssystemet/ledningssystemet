<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Tag;
use Ledningssystemet\Ledningssystemet\Models\User;

class TagPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, Tag $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, Tag $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, Tag $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Tag $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Tag $model): bool
    {
        return false;
    }
}
