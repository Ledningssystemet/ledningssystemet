<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Relation;
use Ledningssystemet\Ledningssystemet\Models\User;

class RelationPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Relation $model): bool
    {
        return $user->can('view', $model->int_relation);
    }

    public function create(User $user): bool
    {
        $type = request()->input('relation_type');
        $class = is_string($type)
            ? (str_contains($type, '\\') ? $type : 'Ledningssystemet\\Ledningssystemet\\Models\\' . $type)
            : null;

        if (!is_string($class) || !str_starts_with($class, 'Ledningssystemet\\Ledningssystemet\\Models\\') || !is_subclass_of($class, \Illuminate\Database\Eloquent\Model::class)) {
            return false;
        }

        $parent = $class::find(request()->input('relation_id'));

        return $parent !== null && $user->can('update', $parent);
    }

    public function update(User $user, Relation $model): bool
    {
        return $user->can('update', $model->int_relation);
    }

    public function delete(User $user, Relation $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Relation $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Relation $model): bool
    {
        return false;
    }
}
