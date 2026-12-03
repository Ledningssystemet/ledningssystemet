<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Risk;
use Ledningssystemet\Ledningssystemet\Models\User;

class RiskPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['riskdepartment.edit', 'riskall.edit', 'riskadministrator.edit']);
    }

    public function view(User $user, Risk $model): bool
    {
        if ($user->hasAnyPermission(['riskadministrator.edit', 'riskall.edit'])) {
            return true;
        }
        if ($model->riskowner_id !== null && $model->riskowner_id == $user->id) {
            return true;
        }

        return $user->hasAnyPermission(['riskdepartment.edit'])
            && $user->int_departments()->where('departments.id', $model->department_id)->exists();
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Risk $model): bool
    {
        return $this->view($user, $model);
    }

    public function delete(User $user, Risk $model): bool
    {
        if ($user->hasAnyPermission(['riskadministrator.edit'])) {
            return true;
        }

        return $user->can('update', $model);
    }

    public function restore(User $user, Risk $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Risk $model): bool
    {
        return false;
    }
}
