<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Illuminate\Auth\Access\Response;
use Ledningssystemet\Ledningssystemet\Models\ProjectTypeActivity;
use Ledningssystemet\Ledningssystemet\Models\ProjectTypeRiskTemplate;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProjectTypeActivityPolicy
{
   public function viewAny(User $user): bool
   {
      return $user->hasAnyPermission(['appsettings.edit']);
   }

   public function view(User $user, ProjectTypeRiskTemplate $model): bool
   {
      return $user->hasAnyPermission(['appsettings.edit']);
   }

   public function create(User $user): bool
   {
      return $user->hasAnyPermission(['appsettings.edit']);
   }

   public function update(User $user, ProjectTypeRiskTemplate $model): bool
   {
      return $user->hasAnyPermission(['appsettings.edit']);
   }

   public function delete(User $user, ProjectTypeRiskTemplate $model): bool
   {
      return $user->can('update', $model);
   }

   public function restore(User $user, ProjectTypeRiskTemplate $model): bool
   {
      return false;
   }

   public function forceDelete(User $user, ProjectTypeRiskTemplate $model): bool
   {
      return false;
   }
}
