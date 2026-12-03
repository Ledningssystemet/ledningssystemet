<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Competence;
use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class CompetencePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Competence $model): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return Modules::active('staff')
            && $user->hasAnyPermission(['employeemanagement.edit', 'subordinateemployeemenagement.edit']);
    }

    public function update(User $user, Competence $model): bool
    {
        if (Modules::inactive('staff')) {
            return false;
        }
        if ($user->hasAnyPermission(['employeemanagement.edit'])) {
            return true;
        }

        if (request()->isMethod('delete') || request()->hasAny(['name', 'description', 'users', 'roles'])) {
            return false;
        }

        return $this->evaluate($user, $model, request()->input('user_id', $model->user_id));
    }

    public function evaluate(User $user, Competence $model, $employeeId): bool
    {
        return Modules::active('staff') && $employeeId && (
            $user->hasAnyPermission(['employeemanagement.edit'])
            || ($user->hasAnyPermission(['subordinateemployeemenagement.edit'])
                && array_key_exists($employeeId, $user->int_reporting_users()))
        );
    }

    public function delete(User $user, Competence $model): bool
    {
        return Modules::active('staff') && $user->hasAnyPermission(['employeemanagement.edit']);
    }

    public function restore(User $user, Competence $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Competence $model): bool
    {
        return false;
    }
}
