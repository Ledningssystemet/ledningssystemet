<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\RequirementSource;
use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluation;
use Ledningssystemet\Ledningssystemet\Models\User;

class RequirementSourcePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['requirements.read', 'requirements.edit'])
            || $user->can('viewAny', ComplianceEvaluation::class);
    }

    public function view(User $user, RequirementSource $model): bool
    {
        return $user->hasAnyPermission(['requirements.read', 'requirements.edit'])
            || $user->can('viewAny', ComplianceEvaluation::class);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['requirements.edit']);
    }

    public function update(User $user, RequirementSource $model): bool
    {
        return $user->hasAnyPermission(['requirements.edit']);
    }

    public function delete(User $user, RequirementSource $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, RequirementSource $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, RequirementSource $model): bool
    {
        return false;
    }
}
