<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Form;
use Ledningssystemet\Ledningssystemet\Models\User;

class FormPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Form $model): bool
    {
        if ($user->hasAnyPermission(['forms.edit'])) {
            return true;
        }

        $context = $model->int_context_object();

        return $context !== null && $user->can('view', $context);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['forms.edit']);
    }

    public function update(User $user, Form $model): bool
    {
        return $user->hasAnyPermission(['forms.edit']);
    }

    public function delete(User $user, Form $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Form $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Form $model): bool
    {
        return false;
    }
}
