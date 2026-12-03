<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationRequirementSource;
use Ledningssystemet\Ledningssystemet\Models\User;

class ComplianceEvaluationRequirementSourcePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function view(User $user, ComplianceEvaluationRequirementSource $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function update(User $user, ComplianceEvaluationRequirementSource $model): bool
    {
        return $user->hasAnyPermission(['complianceevaluations.edit']);
    }

    public function delete(User $user, ComplianceEvaluationRequirementSource $model): bool
    {
        return false;
    }

    public function restore(User $user, ComplianceEvaluationRequirementSource $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ComplianceEvaluationRequirementSource $model): bool
    {
        return false;
    }
}
