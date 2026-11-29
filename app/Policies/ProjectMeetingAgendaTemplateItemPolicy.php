<?php

namespace Ledningssystemet\Ledningssystemet\Policies;

use Ledningssystemet\Ledningssystemet\Models\ProjectMeetingAgendaTemplateItem;
use Ledningssystemet\Ledningssystemet\Models\User;

class ProjectMeetingAgendaTemplateItemPolicy extends ModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function view(User $user, ProjectMeetingAgendaTemplateItem $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function update(User $user, ProjectMeetingAgendaTemplateItem $model): bool
    {
        return $user->hasAnyPermission(['managementtools.edit']);
    }

    public function delete(User $user, ProjectMeetingAgendaTemplateItem $model): bool
    {
        return $user->can('update', $model);
    }

    public function restore(User $user, ProjectMeetingAgendaTemplateItem $model): bool
    {
        return false;
    }

    public function forceDelete(User $user, ProjectMeetingAgendaTemplateItem $model): bool
    {
        return false;
    }
}
