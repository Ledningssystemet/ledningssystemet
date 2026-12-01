@extends('layouts.master')

@section('container')
@php
    $bootstrapUser = auth()->user();
    $canReadAllProjectUsers = $bootstrapUser->can('systemadministrator.edit');
    $projectUsersQuery = \Ledningssystemet\Ledningssystemet\Models\User::query()
        ->with(['int_access_groups' => fn ($query) => $query->select('access_groups.id', 'access_groups.risk_level_id')]);

    if (!$canReadAllProjectUsers) {
        $visibleProjects = \Ledningssystemet\Ledningssystemet\Models\Project::visibleTo($bootstrapUser)
            ->with('int_users:id')
            ->get(['id', 'responsible_user_id']);
        $visibleUserIds = $visibleProjects
            ->flatMap(fn ($project) => collect([$project->responsible_user_id])->concat($project->int_users->pluck('id')))
            ->push($bootstrapUser->id)
            ->filter()
            ->unique()
            ->values();
        $projectUsersQuery->whereIn('id', $visibleUserIds);
    }

    $projectBootstrapUsers = $projectUsersQuery
        ->orderBy('name')
        ->get(['id', 'name', 'enabled']);
    $projectBootstrapAccessGroups = $projectBootstrapUsers
        ->flatMap(fn ($user) => $user->int_access_groups)
        ->unique('id')
        ->map(fn ($group) => ['id' => $group->id, 'risk_level_id' => $group->risk_level_id])
        ->values();
    $projectBootstrap = [
        'users' => $projectBootstrapUsers->map(fn ($user) => [
            'id' => $user->id,
            'name' => $user->name,
            'enabled' => (bool) $user->enabled,
            'access_groups' => $user->int_access_groups->map(fn ($group) => ['id' => $group->id])->values(),
        ])->values(),
        'accessGroups' => $projectBootstrapAccessGroups,
    ];
@endphp
<script>
    window.projectBootstrap = @json($projectBootstrap);
</script>
<app-router></app-router>
@endsection
