<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\CustomPropertyObject;
use Ledningssystemet\Ledningssystemet\Models\User;

class CustomPropertyObjectPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return false;
    }

    public function view(User $user, CustomPropertyObject $model): bool
    {
        return false;
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, CustomPropertyObject $model): bool
    {
        return false;
    }

    public function delete(User $user, CustomPropertyObject $model): bool
    {
        return false;
    }

    public function restore(User $user, CustomPropertyObject $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, CustomPropertyObject $model): bool
    {
        return false;
    }
}
