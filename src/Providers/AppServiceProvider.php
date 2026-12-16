<?php /** @noinspection PhpUndefinedFieldInspection */

/** @noinspection PhpParamsInspection */

namespace Ledningssystemet\Ledningssystemet\Providers;

use Ledningssystemet\Ledningssystemet\Models\ActivityLog;
use Ledningssystemet\Ledningssystemet\Providers\FortifyServiceProvider;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Validator;
use Ledningssystemet\Ledningssystemet\Models\User;
use Laravel\Pennant\Feature;
use Laravel\Pennant\PennantServiceProvider;
use Ledningssystemet\Ledningssystemet\Support\Hooks\HookRegistry;
use Ledningssystemet\Ledningssystemet\Support\Modules;
use Ledningssystemet\Ledningssystemet\Support\SystemSettings;

class AppServiceProvider extends ServiceProvider
{
   /**
    * Register any application services.
    *
    * @return void
    */
   public function register()
   {
      $this->app->singleton(HookRegistry::class);
      $this->app->register(FortifyServiceProvider::class);
      $this->app->register(PennantServiceProvider::class);
      config(['pennant.stores.ledningssystemet' => [
         'driver' => 'database',
         'connection' => null,
         'table' => 'system_settings',
      ]]);
   }

   protected static function shouldSkipGlobalHistory(Model $model): bool
   {
      return $model instanceof ActivityLog;
   }

   protected static function writeGlobalHistory(Model $model, string $event, string $action, array $modified = []): void
   {
      if(self::shouldSkipGlobalHistory($model))
         return;

      $causer = request()->user();
      $causerName = (null !== $causer && isset($causer->name) && '' !== trim((string) $causer->name))
         ? $causer->name
         : 'SYSTEM';

      $builder = activity('model-history')
         ->performedOn($model)
         ->event($event)
         ->withProperties([
            'action' => $action,
            'created_by' => $causerName,
            'modified' => $modified,
         ]);

      if(null !== $causer)
         $builder->causedBy($causer);

      $builder->log($event);
   }

   /**
    * Bootstrap any application services.
    *
    * @return void
    */
   public function boot(): void
   {
      foreach (array_keys(Modules::LABELS) as $module) {
         Feature::store('ledningssystemet')->define($module, function () use ($module): never {
            throw new \LogicException("Missing module setting [{$module}]. Run database migrations.");
         });
      }

      Gate::define('manage-system-settings', fn (User $user) => $user->hasPermissionTo('systemadministrator.edit'));
      foreach (array_keys(SystemSettings::CONTACT_FIELDS) as $name) {
         Feature::store('ledningssystemet')->define($name, function () use ($name): never {
            throw new \LogicException("Missing system setting [{$name}]. Run database migrations.");
         });
      }
      foreach (array_keys(SystemSettings::ASSESSMENT_FIELDS) as $name) {
         Feature::store('ledningssystemet')->define($name, function () use ($name): never {
            throw new \LogicException("Missing system setting [{$name}]. Run database migrations.");
         });
      }

      /* Register event listener for cache flush on database modification, except for session update.
         This is a very ugly, yet powerful, way of at least making sure that any cached data is valid
      */
      DB::listen(function (QueryExecuted $query) {
         if (  (0 !== stripos($query->sql, 'select ')) &&
               (false === stripos($query->sql, '`sessions`'))
            ) {
            Cache::flush();
         }
      });

      Event::listen('eloquent.saving: *', function (string $eventName, array $payload): void {
         $model = $payload[0] ?? null;
         if (!$model instanceof Model || !method_exists($model, 'getValidationRules') || !is_callable([$model, 'getValidationRules'])) {
            return;
         }

         $data = method_exists($model, 'getModelValidationData') && is_callable([$model, 'getModelValidationData'])
            ? $model->getModelValidationData()
            : $model->toArray();
         Validator::make($data, $model->getValidationRules())->validate();
      });

      Event::listen('eloquent.created: *', function (string $eventName, array $payload) {
         $model = $payload[0] ?? null;
         if(!$model instanceof Model)
            return;

         self::writeGlobalHistory($model, 'created', 'C');
      });

      Event::listen('eloquent.updated: *', function (string $eventName, array $payload) {
         $model = $payload[0] ?? null;
         if(!$model instanceof Model || self::shouldSkipGlobalHistory($model))
            return;

         $modified = [];
         foreach(array_keys($model->getChanges()) as $dirtyField)
         {
            if('updated_at' == $dirtyField)
               continue;

            $modified[$dirtyField] = true;
         }

         if(0 === count($modified))
            return;

         self::writeGlobalHistory($model, 'updated', 'U', $modified);
      });

      Event::listen('eloquent.deleted: *', function (string $eventName, array $payload) {
         $model = $payload[0] ?? null;
         if(!$model instanceof Model)
            return;

         self::writeGlobalHistory($model, 'deleted', 'D');
      });

      Model::resolveRelationUsing('history', function (Model $model): MorphMany {
         return $model->morphMany(ActivityLog::class, 'subject');
      });
   }
}
