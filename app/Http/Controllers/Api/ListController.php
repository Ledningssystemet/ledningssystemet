<?php

namespace Ledningssystemet\Ledningssystemet\Http\Controllers\Api;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Controller;

class ListController extends Controller
{
    public function __invoke(string $model)
    {
        $class = 'Ledningssystemet\\Ledningssystemet\\Models\\'.$model;
        abort_unless(is_subclass_of($class, Model::class), 404);

        $instance = new $class;
        abort_unless(method_exists($instance, 'listModifier') && (new \ReflectionMethod($instance, 'listModifier'))->isPublic(), 404);
        Gate::authorize('list', $class);

        $items = $instance->listModifier($class::query())->get();
        $items->each(function (Model $item) {
            $item->setVisible(array_keys($item->getAttributes()));
            $item->setAppends([]);
            $item->setRelations([]);
        });

        return response()->json($items->values());
    }
}
