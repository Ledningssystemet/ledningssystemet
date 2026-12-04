<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Requirement;
use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluation;
use Ledningssystemet\Ledningssystemet\Models\User;

class RequirementPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['requirements.read', 'requirements.edit'])
            || $user->can('viewAny', ComplianceEvaluation::class);
    }

    public function view(User $user, Requirement $model): bool
    {
        return $user->hasAnyPermission(['requirements.read', 'requirements.edit'])
            || $user->can('viewAny', ComplianceEvaluation::class);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['requirements.edit']);
    }

    public function update(User $user, Requirement $model): bool
    {
        return $user->hasAnyPermission(['requirements.edit']);
    }

    public function delete(User $user, Requirement $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Requirement $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Requirement $model): bool
    {
        return false;
    }
}
