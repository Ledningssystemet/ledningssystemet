<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Illuminate\Database\Eloquent\Model;
use Ledningssystemet\Ledningssystemet\Models\User;

abstract class ModelPolicy
{
   public function index(User $user): bool
   {
      return $this->viewAny($user);
   }

   public function before(User $user, string $ability, Model|string $model): ?bool
   {
      if ($user->hasPermissionTo('superadmin.edit')) {
         return true;
      }

      if ($ability !== 'update' || !$model instanceof Model) {
         return null;
      }

      // Preserve the old gate's declared-property check, not Eloquent attributes.
      if (property_exists($model, 'responsible_user_id') && $user->id == $model->responsible_user_id) {
         return true;
      }

      if (property_exists($model, 'responsible_id') && $user->id == $model->responsible_id) {
         return true;
      }

      return null;
   }

   protected static function resolveObject(Model $model): Model
   {
      $objectType = $model->getAttribute('object_type');
      $class = is_string($objectType)
         ? (str_contains($objectType, '\\') ? $objectType : 'Ledningssystemet\\Ledningssystemet\\Models\\' . $objectType)
         : null;

      if (!is_string($class) || !str_starts_with($class, 'Ledningssystemet\\Ledningssystemet\\Models\\') || !is_subclass_of($class, Model::class)) {
         abort(404);
      }

      return $class::findOrFail($model->getAttribute('object_id'));
   }
}
