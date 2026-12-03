<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\File;
use Ledningssystemet\Ledningssystemet\Models\User;

class FilePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, File $model): bool
    {
        return $user->can('view', self::resolveObject($model));
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, File $model): bool
    {
        return $user->can('update', $model->obj());
    }

    public function delete(User $user, File $model): bool
    {
        return $user->can('update', $model->obj());
    }

    public function restore(User $user, File $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, File $model): bool
    {
        return false;
    }
}
