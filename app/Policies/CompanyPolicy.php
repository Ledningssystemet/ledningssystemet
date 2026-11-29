<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Company;
use Ledningssystemet\Ledningssystemet\Models\User;

class CompanyPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return false;
    }

    public function view(User $user, Company $model): bool
    {
        return false;
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, Company $model): bool
    {
        return false;
    }

    public function delete(User $user, Company $model): bool
    {
        return false;
    }

    public function restore(User $user, Company $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Company $model): bool
    {
        return false;
    }
}
