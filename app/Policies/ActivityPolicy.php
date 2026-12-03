<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\Activity;
use Ledningssystemet\Ledningssystemet\Models\Project;
use Ledningssystemet\Ledningssystemet\Models\User;

class ActivityPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
       if( $user->hasAnyPermission(['appsettings.edit'])) {
            return true;
        }
       return request()->has('showmyonly') && (1 == intval(request()->input('showmyonly')));
    }

    public function view(User $user, Activity $model): bool
    {
        if ($model->project_id) {
            $project = $model->int_project;

            return $project && $user->can('view', $project);
        }

        return $model->responsible_user_id == $user->id || $user->hasAnyPermission(['appsettings.edit']);
    }

    public function create(User $user): bool
    {
        $projectId = intval(request()->input('project_id', 0));
        if ($projectId <= 0) {
            return true;
        }

        $project = Project::find($projectId);

        return $project && $user->can('view', $project);
    }

    public function update(User $user, Activity $model): bool
    {
        if ($model->project_id) {
            $project = $model->int_project;

            return $project && ($user->can('update', $project) || $model->responsible_user_id == $user->id);
        }

        return $model->responsible_user_id == $user->id || $user->hasAnyPermission(['appsettings.edit']);
    }

    public function delete(User $user, Activity $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, Activity $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, Activity $model): bool
    {
        return false;
    }
}
