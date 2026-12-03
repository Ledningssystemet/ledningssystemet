<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationRequirementFinding;
use Ledningssystemet\Ledningssystemet\Models\User;

class ComplianceEvaluationRequirementFindingPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function view(User $user, ComplianceEvaluationRequirementFinding $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function update(User $user, ComplianceEvaluationRequirementFinding $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function delete(User $user, ComplianceEvaluationRequirementFinding $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ComplianceEvaluationRequirementFinding $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ComplianceEvaluationRequirementFinding $model): bool
    {
        return false;
    }
}
