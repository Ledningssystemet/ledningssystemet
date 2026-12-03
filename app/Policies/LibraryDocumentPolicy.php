<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\LibraryDocument;
use Ledningssystemet\Ledningssystemet\Models\User;

class LibraryDocumentPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
       if($user->hasAnyPermission(['documents.read', 'documents.edit'])) {
           return true;
       }

       return request()->has('responsible_user_id') && ($user->id == request()->input('responsible_user_id'));
    }

    public function view(User $user, LibraryDocument $model): bool
    {
        return $user->hasAnyPermission(['documents.read', 'documents.edit']) || ($user->id == $model->responsible_user_id);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['documents.edit']);
    }

    public function update(User $user, LibraryDocument $model): bool
    {
        return $user->hasAnyPermission(['documents.edit'])
            || $user->id == $model->responsible_user_id;
    }

    public function delete(User $user, LibraryDocument $model): bool
    {
        return $user->hasAnyPermission(['documents.edit'])
            || $user->id == $model->responsible_user_id;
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
