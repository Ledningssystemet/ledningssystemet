<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Illuminate\Database\Eloquent\Model;
use Ledningssystemet\Ledningssystemet\Models\ProcessActivity;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProcessActivityPolicy extends ModelPolicy
{
    public function before(User $user, string $ability, Model|string $model): ?bool
    {
        if ($ability === 'create') {
            return false;
        }

        return parent::before($user, $ability, $model);
    }

    public function list(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function view(User $user, ProcessActivity $model): bool
    {
        return $user->hasAnyPermission(['processes.read', 'processes.edit']);
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, ProcessActivity $model): bool
    {
        return $user->hasAnyPermission(['processes.edit']);
    }

    public function delete(User $user, ProcessActivity $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProcessActivity $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProcessActivity $model): bool
    {
        return false;
    }
}
