<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationFinding;
use Ledningssystemet\Ledningssystemet\Models\User;

class ComplianceEvaluationRequirementFindingPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function view(User $user, ComplianceEvaluationFinding $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function update(User $user, ComplianceEvaluationFinding $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function delete(User $user, ComplianceEvaluationFinding $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ComplianceEvaluationFinding $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ComplianceEvaluationFinding $model): bool
    {
        return false;
    }
}
