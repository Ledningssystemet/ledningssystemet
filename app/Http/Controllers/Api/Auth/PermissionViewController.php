<?php

namespace Ledningssystemet\Ledningssystemet\Http\Controllers\Api\Auth;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Controller;
use Ledningssystemet\Ledningssystemet\Support\Modules;

class PermissionViewController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $token = $user->currentAccessToken();
        $context = [
            'user' => $user->getAuthIdentifier(),
            'token' => $token instanceof Model ? $token->getKey() : null,
            'input' => $request->all(),
        ];

        $permissions = Cache::rememberForever('permissions.view.'.hash('sha256', json_encode($context, JSON_THROW_ON_ERROR)), function () use ($user) {
            $models = [];
            foreach (array_keys(Gate::policies()) as $model) {
                if (!str_starts_with($model, 'Ledningssystemet\\Ledningssystemet\\Models\\') || !is_subclass_of($model, Model::class)) {
                    continue;
                }

                $abilities = [
                    'viewAny' => Gate::forUser($user)->allows('viewAny', $model),
                    'create' => Gate::forUser($user)->allows('create', $model),
                ];
                if (in_array(true, $abilities, true)) {
                    $models[lcfirst(class_basename($model))] = $abilities;
                }
            }

            $modules = [];
            foreach (array_keys(Modules::LABELS) as $module) {
                $modules[$module] = Modules::active($module);
            }

            return [
                'permissions' => $user->getAllPermissions()->pluck('name')->values()->all(),
                'currentUserId' => $user->getAuthIdentifier(),
                'models' => (object) $models,
                'modules' => $modules,
            ];
        });

        return response()->json($permissions);
    }
}
