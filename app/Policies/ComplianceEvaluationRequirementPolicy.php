<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationRequirement;
use Ledningssystemet\Ledningssystemet\Models\User;

class ComplianceEvaluationRequirementPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function view(User $user, ComplianceEvaluationRequirement $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function update(User $user, ComplianceEvaluationRequirement $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function delete(User $user, ComplianceEvaluationRequirement $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ComplianceEvaluationRequirement $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ComplianceEvaluationRequirement $model): bool
    {
        return false;
    }
}
