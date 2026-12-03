<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\QualificationUser;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class QualificationUserPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return Modules::active('staff')
            && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function view(User $user, QualificationUser $model): bool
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

        return $model->user_id && array_key_exists($model->user_id, $user->int_reporting_users());
    }

    public function create(User $user): bool
    {
        return Modules::active('staff')
            && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function update(User $user, QualificationUser $model): bool
    {
        return $this->view($user, $model);
    }

    public function delete(User $user, QualificationUser $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, QualificationUser $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, QualificationUser $model): bool
    {
        return false;
    }
}
