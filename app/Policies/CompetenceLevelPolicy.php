<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\CompetenceLevel;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class CompetenceLevelPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, CompetenceLevel $model): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return Modules::active('staff')
            && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function update(User $user, CompetenceLevel $model): bool
    {
        if (Modules::inactive('staff')) {
            return false;
        }
        if ($user->hasAnyPermission(['employeemanagement.edit'])) {
            return true;
        }
        if (! $user->hasAnyPermission(['subordinateemployeemenagement.edit'])) {
            return false;
        }

        return $model->user_id && User::where('id', $model->user_id)
            ->where('manager_user_id', $user->id)->exists();
    }

    public function delete(User $user, CompetenceLevel $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, CompetenceLevel $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, CompetenceLevel $model): bool
    {
        return false;
    }
}
