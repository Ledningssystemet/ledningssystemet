<?php

namespace Ledningssystemet\Ledningssystemet\Http\Controllers\Api;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Controller;
use Ledningssystemet\Ledningssystemet\Models\User;

class SystemRolesController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $systemRoles = Cache::rememberForever('systemroles', function (): array {
            return [
                'documentpublishers' => User::query()
                    ->where(function (Builder $query) {
                        $query->permission('documentpublisher.edit')
                            ->orWhereHas('int_access_groups.permissions', function (Builder $permissionQuery) {
                                $permissionQuery->where('permissions.name', 'documentpublisher.edit');
                            })
                            ->orWhereHas('int_access_groups.permissions', function (Builder $permissionQuery) {
                                $permissionQuery->where('permissions.name', 'superadmin.edit')
                                    ->where('permissions.guard_name', 'web');
                            });
                    })
                    ->orderBy('name')
                    ->get(['id', 'name']),
                'riskowners' => User::whereHas('int_access_groups', function (Builder $query) {
                    $query->whereNotNull('risk_level_id');
                })
                    ->orderBy('name')
                    ->get(['id', 'name']),
            ];
        });

        return response()->json($systemRoles);
    }
}
