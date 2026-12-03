<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\User;
use Ledningssystemet\Ledningssystemet\Models\UserNotificationChannel;

class UserNotificationChannelPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
       return $user->hasAnyPermission(['systemadministrator.edit'])
             || ((int) request()->input('user_id',0) === (int) $user->id);
    }

    public function view(User $user, UserNotificationChannel $model): bool
    {
        return ($model->user_id == $user->id) || $user->hasAnyPermission(['systemadministrator.edit']);
    }

    public function create(User $user): bool
    {
       return $user->hasAnyPermission(['systemadministrator.edit'])
          || (int) request()->input('user_id') === (int) $user->id;
    }

    public function update(User $user, UserNotificationChannel $model): bool
    {
        return $user->hasAnyPermission(['systemadministrator.edit'])
            || ($model->user_id == $user->id
                && (int) request()->input('user_id', $model->user_id) === (int) $model->user_id);
    }

    public function delete(User $user, UserNotificationChannel $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, UserNotificationChannel $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, UserNotificationChannel $model): bool
    {
        return false;
    }
}
