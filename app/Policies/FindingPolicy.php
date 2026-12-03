<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Finding;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class FindingPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('finding') && $user->hasAnyPermission(['findings.read', 'findings.edit']);
    }

    public function view(User $user, Finding $model): bool
    {
        return Modules::active('finding') && $user->hasAnyPermission(['findings.read', 'findings.edit']);
    }

    public function create(User $user): bool
    {
        return Modules::active('finding');
    }

    public function update(User $user, Finding $model): bool
    {
        return Modules::active('finding') && $user->hasAnyPermission(['findings.edit']);
    }

    public function delete(User $user, Finding $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Finding $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Finding $model): bool
    {
        return false;
    }
}
