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
        return true;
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
