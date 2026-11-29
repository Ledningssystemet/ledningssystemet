<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProjectMeetingAgendaTemplate;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProjectMeetingAgendaTemplatePolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ProjectMeetingAgendaTemplate $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ProjectMeetingAgendaTemplate $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ProjectMeetingAgendaTemplate $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProjectMeetingAgendaTemplate $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProjectMeetingAgendaTemplate $model): bool
    {
        return false;
    }
}
