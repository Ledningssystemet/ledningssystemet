<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\LibraryDocument;
use Ledningssystemet\Ledningssystemet\Models\User;

class LibraryDocumentPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, LibraryDocument $model): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, LibraryDocument $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit'])
            || $user->id == $model->responsible_user_id;
    }

    public function delete(User $user, LibraryDocument $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function restore(User $user, LibraryDocument $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, LibraryDocument $model): bool
    {
        return false;
    }
}
