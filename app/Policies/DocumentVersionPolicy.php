<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\DocumentVersion;
use Ledningssystemet\Ledningssystemet\Models\User;

class DocumentVersionPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
       if($user->hasAnyPermission(['documents.read', 'documents.edit'])) {
           return true;
       }

       return request()->has('approver_id') && ($user->id == request()->input('approver_id'));
    }

    public function view(User $user, DocumentVersion $model): bool
    {
        return $user->id == $model->approver_id
            || $user->id == $model->int_library_document->responsible_user_id
            || $user->hasAnyPermission(['documents.read', 'documents.edit']);
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, DocumentVersion $model): bool
    {
        return $user->hasAnyPermission(['documents.edit'])
            || $model->int_library_document->responsible_user_id == $user->id;
    }

    public function delete(User $user, DocumentVersion $model): bool
    {
        return ! $model->approved_at && $user->can('update', $model);
    }

    public function restore(User $user, DocumentVersion $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, DocumentVersion $model): bool
    {
        return false;
    }
}
