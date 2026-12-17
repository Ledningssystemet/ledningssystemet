@extends('layouts.master')

@section('container')
@php
    $bootstrapUser = auth()->user();
    $canAssignProjectUsers = $bootstrapUser->hasPermissionTo('systemadministrator.edit')
        || $bootstrapUser->can('create', \Ledningssystemet\Ledningssystemet\Models\Project::class)
        || \Ledningssystemet\Ledningssystemet\Models\Project::visibleTo($bootstrapUser)->exists();
    $projectUsersQuery = \Ledningssystemet\Ledningssystemet\Models\User::query()
        ->with(['int_access_groups' => fn ($query) => $query->select('access_groups.id', 'access_groups.risk_level_id')]);

    if (!$canAssignProjectUsers) {
        $projectUsersQuery->whereKey($bootstrapUser->id);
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
