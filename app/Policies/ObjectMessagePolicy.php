<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ObjectMessage;
use Ledningssystemet\Ledningssystemet\Models\User;

class ObjectMessagePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, ObjectMessage $model): bool
    {
        return $user->can('view', self::resolveObject($model));
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, ObjectMessage $model): bool
    {
        return false;
    }

    public function delete(User $user, ObjectMessage $model): bool
    {
        return $user->can('update', self::resolveObject($model));
    }

    public function restore(User $user, ObjectMessage $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ObjectMessage $model): bool
    {
        return false;
    }
}
