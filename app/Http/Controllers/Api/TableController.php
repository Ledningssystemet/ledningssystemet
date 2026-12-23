<?php

namespace Ledningssystemet\Ledningssystemet\Http\Controllers\Api;

use Ledningssystemet\Ledningssystemet\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;
use Illuminate\Http\Request;
use Ledningssystemet\Ledningssystemet\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Spatie\QueryBuilder\AllowedInclude;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\Exceptions\InvalidFieldQuery;
use Spatie\QueryBuilder\QueryBuilder;

class TableController extends Controller
{
   public function index($model, $namespace = 'Ledningssystemet\\Ledningssystemet\\Models')
   {
      // Ensure user is authenticated
      if (!auth()->check()) {
         abort(401);
      }

      // Derive classname
      $classname = !str_contains($model, '\\') && is_subclass_of($namespace . '\\' . $model, Model::class) ? $namespace . '\\' . $model : null;

      // Ensure class exist
      if (!$classname)
         abort(404);

      // Ensure user have correct access
      if (!Gate::allows('viewAny', $classname) && !Gate::allows('index', $classname)) {
         abort(403);
      }

      $requestedFieldSelection = self::getRequestedFieldSelection($classname);
      self::applyQueryableFieldSelection($requestedFieldSelection);
      $allowedFields = method_exists($classname, 'getAllowedFields')
         ? $classname::getAllowedFields()
         : self::getDefaultAllowedFields($classname);
      if ($requestedFieldSelection !== null) {
         $allowedFields = array_values(array_unique([...$allowedFields, ...$requestedFieldSelection['queryable']]));
      }

      // Perform index using query parameters for filtering/sorting/search/pagination
      $query = $classname::query();
      if (method_exists($classname, 'scopeVisibleTo')) {
         $query->visibleTo(request()->user());
      }

      $queryBuilder = QueryBuilder::for($query)
         ->allowedFilters(...(
         method_exists($classname, 'getAllowedFilters')
            ? $classname::getAllowedFilters()
            : self::getDefaultAllowedFilters($classname)
         ))
         ->allowedSorts(...(
         method_exists($classname, 'getAllowedSorts')
            ? $classname::getAllowedSorts()
            : self::getDefaultAllowedSorts($classname)
         ))
         ->allowedFields(...$allowedFields)
         ->allowedIncludes(...(
         method_exists($classname, 'getAllowedIncludes')
            ? $classname::getAllowedIncludes()
            : self::getDefaultAllowedIncludes($classname)
         ));

      $retval = request()->filled('per_page')
         ? $queryBuilder->paginate((int)request()->query('per_page'))->appends(request()->query())
         : $queryBuilder->get();

      // Perform security validation to make sure we do not reveal unauthorized data by applying filtering
      $filteredRetval = $retval->reject(function ($item) {
         if (!Gate::allows('view', $item)) {
            // Since this shall not happen, we need to report it as a bug
            Log::critical(auth()->user()->name . ' tried to index ' . get_class($item) . ' but received an authorized item (id ' . $item->id . '). Query: ' . json_encode(request()->all()));
            return true;
         }

         return false;
      });

      if ('Illuminate\Pagination\LengthAwarePaginator' == $retval::class)
         $retval->setCollection($filteredRetval);
      else
         $retval = $filteredRetval;

      self::applyRequestedFieldSelection($retval, $requestedFieldSelection);

      // Return response
      return response()->json($retval);
   }

   protected static function getDefaultAllowedFilters(string $classname): array
   {
      $model = new $classname();
      $visibleFields = self::getVisibleFields($model);
      $allowedFilters = [];

      foreach ($visibleFields as $field) {
         if (self::isRelationPath($field)) {
            $allowedFilters[] = AllowedFilter::partial($field);
            continue;
         }

         if (!self::isQueryableColumn($model, $field)) {
            continue;
         }

         if (self::isBooleanField($model, $field) || self::isNumericField($model, $field)) {
            $allowedFilters[] = AllowedFilter::exact($field);
            continue;
         }

         if (self::isTextField($model, $field)) {
            $allowedFilters[] = AllowedFilter::partial($field);
         }
      }

      return $allowedFilters;
   }

   protected static function getDefaultAllowedSorts(string $classname): array
   {
      $model = new $classname();
      $visibleFields = self::getVisibleFields($model);
      $allowedSorts = [];

      foreach ($visibleFields as $field) {
         if (self::isRelationPath($field) || !self::isQueryableColumn($model, $field)) {
            continue;
         }

         if (self::isBooleanField($model, $field) || self::isNumericField($model, $field) || self::isTextField($model, $field)) {
            $allowedSorts[] = AllowedSort::field($field);
         }
      }

      return $allowedSorts;
   }

   protected static function getDefaultAllowedIncludes(string $classname): array
   {
      $model = new $classname();
      $allowedIncludes = [];

      foreach (get_class_methods($classname) as $method) {
         if (method_exists(Model::class, $method) || Str::startsWith($method, ['get', 'set', 'scope'])) {
            continue;
         }

         if (!self::canIncludeRelation($model, $method)) {
            continue;
         }

         $allowedIncludes[] = AllowedInclude::relationship($method);
      }

      return $allowedIncludes;
   }

   protected static function getDefaultAllowedFields(string $classname): array
   {
      $model = new $classname();
      $allowedFields = [];

      foreach (self::getVisibleFields($model) as $field) {
         if (self::isRelationPath($field)) {
            continue;
         }

         $allowedFields[] = $field;
      }

      return $allowedFields;
   }

   protected static function getVisibleFields(Model $model): array
   {
      return $model->getVisible();
   }

   protected static function canIncludeRelation(Model $model, string $method): bool
   {
      try {
         return $model->{$method}() instanceof Relation && Gate::allows('index', $model->{$method}()->getRelated()::class);
      } catch (\Throwable $e) {
         return false;
      }
   }

   protected static function isQueryableColumn(Model $model, string $field): bool
   {
      return in_array($field, self::getColumnListing($model), true);
   }

   protected static function isAccessorField(Model $model, string $field): bool
   {
      return method_exists($model, 'hasGetMutator') && $model->hasGetMutator($field);
   }

   protected static function isRelationPath(string $field): bool
   {
      return str_contains($field, '.');
   }

   protected static function isBooleanField(Model $model, string $field): bool
   {
      return self::matchesCast($model, $field, ['bool', 'boolean']);
   }

   protected static function isNumericField(Model $model, string $field): bool
   {
      return self::matchesCast($model, $field, ['int', 'integer', 'real', 'float', 'double', 'decimal']) || Str::endsWith($field, '_id') || $field === 'id';
   }

   protected static function isTextField(Model $model, string $field): bool
   {
      if (self::matchesCast($model, $field, ['array', 'json', 'object', 'collection', 'date', 'datetime', 'immutable_date', 'immutable_datetime', 'timestamp'])) {
         return false;
      }

      return !self::isBooleanField($model, $field) && !self::isNumericField($model, $field);
   }

   protected static function matchesCast(Model $model, string $field, array $types): bool
   {
      $cast = $model->getCasts()[$field] ?? null;

      if (!is_string($cast)) {
         return false;
      }

      $normalizedCast = Str::before($cast, ':');

      return in_array($normalizedCast, $types, true);
   }

   protected static function getColumnListing(Model $model): array
   {
      static $columnsPerTable = [];

      $table = $model->getTable();

      if (!array_key_exists($table, $columnsPerTable)) {
         $columnsPerTable[$table] = Schema::getColumnListing($table);
      }

      return $columnsPerTable[$table];
   }

   protected static function getRequestedFieldSelection(string $classname): ?array
   {
      $requestedFields = request()->query('fields');

      if (!is_array($requestedFields)) {
         return null;
      }

      $table = (new $classname())->getTable();
      $modelFields = $requestedFields[$table] ?? $requestedFields['_'] ?? null;

      if (!is_string($modelFields) || trim($modelFields) === '') {
         return null;
      }

      $visibleFields = array_values(array_unique(array_filter(array_map(
         static fn($field) => trim((string)$field),
         explode(',', $modelFields)
      ))));

      if ($visibleFields === []) {
         return null;
      }

      $model = new $classname();
      $allowedFields = method_exists($classname, 'getAllowedFields')
         ? $classname::getAllowedFields()
         : self::getDefaultAllowedFields($classname);
      $customFields = [];
      if (method_exists($classname, 'getCustomProperties') && count(array_filter($visibleFields, static fn($field) => str_starts_with($field, 'customproperty_')))) {
         $customFields = $classname::getCustomProperties()
            ->map(static fn($property) => 'customproperty_' . $property->id)
            ->all();
      }
      $allowedResponseFields = array_values(array_unique([...$allowedFields, ...$customFields]));
      $unknownFields = collect($visibleFields)->reject(static fn($field) => in_array($field, $allowedResponseFields, true) || in_array($table . '.' . $field, $allowedResponseFields, true));
      if ($unknownFields->isNotEmpty()) {
         throw InvalidFieldQuery::fieldsNotAllowed($unknownFields, collect($allowedResponseFields));
      }

      $appends = array_values(array_unique([...$model->getAppends(), ...$customFields]));
      $requestedAppends = array_values(array_intersect($visibleFields, $appends));
      $queryableFields = array_values(array_diff($visibleFields, $appends));
      $queryableFields[] = $model->getKeyName();

      // Undeclared policy or accessor dependencies require a full model for correctness.
      $needsFullModel = !method_exists($model, 'getAuthorizationFields');
      if (method_exists($model, 'getAuthorizationFields')) {
         $queryableFields = [...$queryableFields, ...$model->getAuthorizationFields()];
      }
      $dependencies = method_exists($model, 'getFieldDependencies') ? $model->getFieldDependencies() : [];
      foreach ($requestedAppends as $field) {
         if (in_array($field, $customFields, true)) {
            continue;
         }
         if (!array_key_exists($field, $dependencies)) {
            $needsFullModel = true;
            continue;
         }
         $queryableFields = [...$queryableFields, ...$dependencies[$field]];
      }
      if ($needsFullModel) {
         $queryableFields = [...$queryableFields, ...self::getColumnListing($model)];
      }

      return [
         'table' => $table,
         'visible' => $visibleFields,
         'queryable' => array_values(array_unique($queryableFields)),
      ];
   }

   protected static function applyRequestedFieldSelection(LengthAwarePaginator|Collection $retval, ?array $requestedFieldSelection): void
   {
      if ($requestedFieldSelection === null) {
         return;
      }

      $visibleFields = $requestedFieldSelection['visible'] ?? [];
      $items = $retval instanceof LengthAwarePaginator ? $retval->getCollection() : $retval;

      $items->each(function (Model $model) use ($visibleFields) {
         $appends = array_values(array_intersect($model->getAppends(), $visibleFields));
         $model->setVisible($visibleFields);
         $model->setAppends($appends);
      });
   }

   protected static function applyQueryableFieldSelection(?array $requestedFieldSelection): void
   {
      if ($requestedFieldSelection === null) {
         return;
      }

      $queryableFields = $requestedFieldSelection['queryable'] ?? [];
      $table = $requestedFieldSelection['table'] ?? null;

      if ($queryableFields === [] || !is_string($table) || $table === '') {
         return;
      }

      $sanitizedFields = request()->query('fields');
      if (!is_array($sanitizedFields)) {
         $sanitizedFields = [];
      }

      $sanitizedFields[$table] = implode(',', $queryableFields);
      $sanitizedFields['_'] = $sanitizedFields[$table];

      request()->merge(['fields' => $sanitizedFields]);
   }

   public function show($model, $id, $namespace = 'Ledningssystemet\\Ledningssystemet\\Models')
   {
      // Derive classname
      $classname = !str_contains($model, '\\') && is_subclass_of($namespace . '\\' . $model, Model::class) ? $namespace . '\\' . $model : null;

      // Ensure class exist
      if (!$classname)
         abort(404);

      // Ensure item exists
      $retval = $classname::findOrFail($id);

      // Ensure user have correct access
      if (!Gate::allows('view', $retval)) {
         abort(403);
      }

      // Return response
      return response()->json($retval);
   }

   public function create($model, $namespace = 'Ledningssystemet\\Ledningssystemet\\Models')
   {
      // Derive classname
      $classname = !str_contains($model, '\\') && is_subclass_of($namespace . '\\' . $model, Model::class) ? $namespace . '\\' . $model : null;

      // Ensure class exist
      if (!$classname)
         abort(404);

      // Ensure user have correct access
      if (!Gate::allows('create', $classname)) {
         abort(403);
      }

      if (is_a($classname, \Ledningssystemet\Ledningssystemet\Models\Supplier::class, true)) {
         $classname::validateCategoryAssessmentsRequest(request());
      }

      // Create new item
      $newitem = DB::transaction(fn () => $classname::create(request()->all()));

      // Return response
      return response()->json($newitem);
   }

   public function update($model, $id, $namespace = 'Ledningssystemet\\Ledningssystemet\\Models')
   {
      // Derive classname
      $classname = !str_contains($model, '\\') && is_subclass_of($namespace . '\\' . $model, Model::class) ? $namespace . '\\' . $model : null;

      // Ensure class exist
      if (!$classname)
         abort(404);

      // Ensure item exists
      $retval = $classname::findOrFail($id);

      // Ensure user have correct access
      if (!Gate::allows('update', $retval)) {
         abort(403);
      }

      if (is_a($classname, \Ledningssystemet\Ledningssystemet\Models\Supplier::class, true)) {
         $classname::validateCategoryAssessmentsRequest(request());
      }

      // Update item
      DB::transaction(fn () => $retval->update(request()->all()));

      // Return response
      return response()->json($retval);
   }

   public function delete($model, $id, $namespace = 'Ledningssystemet\\Ledningssystemet\\Models')
   {
      // Derive classname
      $classname = !str_contains($model, '\\') && is_subclass_of($namespace . '\\' . $model, Model::class) ? $namespace . '\\' . $model : null;

      // Ensure class exist
      if (!$classname)
         abort(404);

      // Ensure item exists
      $retval = $classname::findOrFail($id);

      // Ensure user have correct access
      if (!Gate::allows('delete', $retval)) {
         abort(403);
      }

      DB::beginTransaction();

      // Perform delete
      $retval->delete();

      DB::commit();

      // Return response
      return response()->json([]);
   }

   public function customAction($model, $id, $action, $namespace = 'Ledningssystemet\\Ledningssystemet\\Models')
   {
      // Derive classname
      $classname = !str_contains($model, '\\') && is_subclass_of($namespace . '\\' . $model, Model::class) ? $namespace . '\\' . $model : null;

      // Ensure class exist
      if (!$classname)
         abort(404);

      // Ensure item exists
      $retval = $classname::findOrFail($id);

      // Ensure function exists
      if (!property_exists($retval, 'actions') ||
         !is_array($retval->actions) ||
         (false === array_search($action, $retval->actions)))
         abort(404);

      // Ensure user have at least view access. Note: The functions are responsible for authorization checks
      if (!Gate::allows('view', $retval)) {
         abort(403);
      }

      // Custom actions may return downloads or other HTTP responses.
      $result = $retval->$action();

      return $result instanceof \Symfony\Component\HttpFoundation\Response
         ? $result
         : response()->json($result);
   }
}
