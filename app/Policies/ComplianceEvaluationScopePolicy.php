<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Illuminate\Auth\Access\Response;
use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationScope;
use Ledningssystemet\Ledningssystemet\Models\User;

class ComplianceEvaluationScopePolicy
{
   public function viewAny(User $user): bool
   {
      return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
   }

   public function view(User $user, ComplianceEvaluationScope $model): bool
   {
      return $user->hasAnyPermission(['complianceevaluations.read', 'complianceevaluations.edit']);
   }

   public function create(User $user): bool
   {
      return $user->hasAnyPermission(['complianceevaluations.edit']);
   }

   public function update(User $user, ComplianceEvaluationScope $model): bool
   {
      return $user->hasAnyPermission(['complianceevaluations.edit']);
   }

   public function delete(User $user, ComplianceEvaluationScope $model): bool
   {
      return $user->can('update', $model);
   }

   public function restore(User $user, ComplianceEvaluationScope $model): bool
   {
      return false;
   }

   public function forceDelete(User $user, ComplianceEvaluationScope $model): bool
   {
      return false;
   }
}
