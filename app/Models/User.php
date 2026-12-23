<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Illuminate\Support\Facades\Log;
use Ledningssystemet\Ledningssystemet\Traits\HasCustomProperties;
use Illuminate\Support\Facades\Cache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOneThrough;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Traits\HasRoles;
use Ledningssystemet\Ledningssystemet\Models\Concerns\DefersRelationAttributeSync;


class User extends Authenticatable
{
   use HasApiTokens, Notifiable, HasCustomProperties, TwoFactorAuthenticatable, HasRoles {
      hasPermissionTo as protected hasPermissionToWithoutSuperadmin;
   }
   use DefersRelationAttributeSync;

   protected string $guard_name = 'web';
   
   public function listModifier(Builder $query): Builder
   {
      if (request()->has('riskowners')) {
         return $query->whereHas('int_access_groups', function (Builder $groups) {
            $groups->whereNotNull('risk_level_id');
         })->select('id', 'name')->orderBy('name')->orderBy('id');
      }

      $query->getModel()->mergeCasts(['enabled' => 'boolean']);
      return $query->select('id', 'name', 'enabled')->orderBy('name')->orderBy('id');
   }

   public static function getPrettyName($plural = false){ if($plural) { return __("Users"); } else { return __("User"); }}


   /**
    * Bootstrap any application services.
    *
    * @return void
    */
   public static function boot()
   {
      parent::boot();

      static::saving(function ($model) {
         if (!$model->exists)
            $model->password = bcrypt(bcrypt(date("YmdHis")));

         Validator::make($model->getModelValidationData(), $model->getValidationRules())->validate();
         
         // Ensure that we do not create a circular manager structure if manually editing
         if(($model->manager_user_id) && (null != auth()->user()))
         {
            $potentialManagers = $model->int_potential_managers();
            if(!array_key_exists($model->manager_user_id, $potentialManagers))
               abort(400, __("You have selected a manager which is not valid. This would cause a loop in the organizational structure"));
         }
      });

   }
  
   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'departments',
      'org_roles',
      'status',
      'direct_reports',
      'activitiescount',
      'agreementcount',
      'assetscount',
      'controlscount',
      'control_actionscount',
      'customercount',
      'findingscount',
      'incidentscount',
      'information_typescount',
      'objectivescount',
      'processescount',
      'process_performance_metricscount',
      'projectcount',
      'projectactivitycount',
      'riskscount',
      'supplierscount',
      'access_groups',
      'status_email_days',
      'mfa_status',
   ];

   public function getAuthorizationFields(): array
   {
      return ['id'];
   }

   public function getFieldDependencies(): array
   {
      return [
         'access' => [],
         'departments' => [],
         'org_roles' => [],
         'status' => ['enabled', 'external_id'],
         'direct_reports' => [],
         'activitiescount' => [],
         'agreementcount' => [],
         'assetscount' => [],
         'controlscount' => [],
         'control_actionscount' => [],
         'customercount' => [],
         'findingscount' => [],
         'incidentscount' => [],
         'information_typescount' => [],
         'objectivescount' => [],
         'processescount' => [],
         'process_performance_metricscount' => [],
         'projectcount' => [],
         'projectactivitycount' => [],
         'riskscount' => [],
         'supplierscount' => [],
         'access_groups' => [],
         'status_email_days' => ['email_notification_settings'],
         'mfa_status' => ['two_factor_secret', 'two_factor_recovery_codes', 'two_factor_confirmed_at'],
      ];
   }

   public function getMfaStatusAttribute(): string
   {
      if (!empty($this->two_factor_secret) && !empty($this->two_factor_recovery_codes) && !empty($this->two_factor_confirmed_at))
         return 'configured';

      if (!empty($this->two_factor_secret) || !empty($this->two_factor_recovery_codes) || !empty($this->two_factor_confirmed_at))
         return 'started';

      return 'not_configured';
   }

   public function getAccessAttribute($user = null)
   {
      if(null == $user)
         $user = auth()->user();

      if(null == $user)
         return null;

      return ['create' => $user->can('create', $this), 'read' => $user->can('view', $this), 'update' => $user->can('update', $this), 'delete' => $user->can('delete', $this)];
   }

   
   public function getStatusAttribute()
   {
      return app(\Ledningssystemet\Ledningssystemet\Support\Hooks\HookRegistry::class)->around(
         static::class . '::getStatusAttribute',
         fn () => $this->getStatusAttributeWithoutHooks(),
         $this
      );
   }

   private function getStatusAttributeWithoutHooks()
   {
      if(!$this->enabled)
         return ['icon' => 'account_circle_off', 'level' => 'warning', 'text' => __('Deactivated user')];

      if($this->external_id)
         return ['icon' => 'cloud', 'level' => 'info', 'text' => __('External user')];
      
      return null;
   }
   
   public function getDepartmentsAttribute()
   {
      $retval = [];
      foreach($this->int_departments as $obj)
         $retval[] = array('id' => $obj->id, 'name' => $obj->name);
      return $retval;
   }
   
   public function setDepartmentsAttribute($value)
   {
      $ids = self::relationIds($value);
      $this->syncRelationAttribute('departments', fn ($model) => $model->int_departments()->sync($ids));
   }
   
   public function getOrgRolesAttribute()
   {
      $retval = [];
      foreach($this->int_roles as $obj)
         $retval[] = array('id' => $obj->id, 'name' => $obj->name);
      return $retval;
   }

   public function setOrgRolesAttribute($value)
   {
      $ids = self::relationIds($value);
      $this->syncRelationAttribute('org_roles', fn ($model) => $model->int_roles()->sync($ids));
   }


   public function getAccessGroupsAttribute()
   {
      $retval = [];
      foreach($this->int_access_groups as $obj)
         $retval[] = array('id' => $obj->id, 'name' => $obj->name);
      return $retval;
   }

   public function setAccessGroupsAttribute($value)
   {
      $ids = self::relationIds($value);
      $this->syncRelationAttribute('access_groups', fn ($model) => $model->int_access_groups()->sync($ids));
   }

   private static function relationIds($value): array
   {
      return collect($value ?? [])
         ->map(fn ($item) => is_array($item) ? ($item['id'] ?? null) : (is_object($item) ? ($item->id ?? null) : $item))
         ->filter(fn ($id) => $id !== null && $id !== '')
         ->map(fn ($id) => (int) $id)
         ->unique()
         ->values()
         ->all();
   }
   public function getDirectReportsAttribute()
   {
      $retval = [];
      foreach($this->int_reporting_users(0) as $obj)
         $retval[] = array('id' => $obj->id, 'name' => $obj->name);
      return $retval;
   }
   
   public function getActivitiescountAttribute()
   {
      return DB::table('activities')->where('responsible_user_id', $this->id)->count();
   }

   public function getAgreementcountAttribute()
   {
      return DB::table('agreements')->where('responsible_user_id', $this->id)->count();
   }

   public function getAssetscountAttribute()
   {
      return DB::table('assets')->where('responsible_user_id', $this->id)->count();
   }

   public function getControlscountAttribute()
   {
      return DB::table('controls')->where('responsible_user_id', $this->id)->count();
   }

   public function getControlActionscountAttribute()
   {
      return DB::table('control_actions')->where('responsible_id', $this->id)->count();
   }

   public function getCustomercountAttribute()
   {
      return DB::table('customers')->where('responsible_user_id', $this->id)->count();
   }

   public function getFindingscountAttribute()
   {
      return DB::table('findings')->where('responsible_user_id', $this->id)->count();
   }

   public function getIncidentscountAttribute()
   {
      return DB::table('incidents')->where('responsible_user_id', $this->id)->count();
   }

   public function getInformationTypescountAttribute()
   {
      return DB::table('information_types')->where('responsible_user_id', $this->id)->count();
   }

   public function getObjectivescountAttribute()
   {
      return DB::table('objectives')->where('responsible_user_id', $this->id)->count();
   }

   public function getProcessescountAttribute()
   {
      return DB::table('processes')->where('responsible_user_id', $this->id)->count();
   }

   public function getProcessPerformanceMetricscountAttribute()
   {
      return DB::table('process_performance_metrics')->where('responsible_user_id', $this->id)->count();
   }

   public function getProjectcountAttribute()
   {
      return DB::table('projects')->where('responsible_user_id', $this->id)->count();
   }

   public function getProjectactivitycountAttribute()
   {
      return DB::table('project_activities')->where('responsible_user_id', $this->id)->count();
   }

   public function getRiskscountAttribute()
   {
      return DB::table('risks')->where('riskowner_id', $this->id)->count();
   }

   public function getSupplierscountAttribute()
   {
      return DB::table('suppliers')->where('responsible_user_id', $this->id)->count();
   }

   
   

   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'name',
      'email',
      'enabled',
      'created_at',
      'updated_at',
      'external_id',
      'title',
      'departments',
      'org_roles',
      'status',
      'manager_user_id',
      'direct_reports',
      'activitiescount',
      'agreementcount',
      'assetscount',
      'controlscount',
      'control_actionscount',
      'customercount',
      'findingscount',
      'incidentscount',
      'information_typescount',
      'objectivescount',
      'processescount',
      'process_performance_metricscount',
      'projectcount',
      'projectactivitycount',
      'riskscount',
      'supplierscount',
      'last_login_at',
      'access_groups',
      'email_notification_settings',
      'status_email_days',
      'mfa_status',
   ];

   
   /**
    * The attributes that are mass assignable.
    *
    * @var array<int, string>
    */
   protected $fillable = [
      'name',
      'title',
      'email',
      'password',
      'enabled',
      'org_roles',
      'departments',
      'access_groups',
      'manager_user_id',
      'status_email_days',
   ];

   /**
    * Default attribute values.
    *
    * @var array<string, mixed>
    */
   protected $attributes = [
      'email_notification_settings' => '{"status_email":{"monday":true,"tuesday":false,"wednesday":false,"thursday":false,"friday":false,"saturday":false,"sunday":false}}',
   ];


   /**
    * The attributes that should be hidden for serialization.
    *
    * @var array<int, string>
    */
   protected $hidden = [
      'password',
      'remember_token',
      'two_factor_secret',
      'two_factor_recovery_codes',
   ];
   
   /**
    * The attributes that should be cast.
    *
    * @var array<string, string>
    */
   protected $casts = [
      'email_verified_at' => 'datetime',
      'two_factor_confirmed_at' => 'datetime',
   ];
   

   /**
    * The public actions available
    */
   public $actions = [
      'issuetoken',
      'reassign',
      'resetpasssword',
      'resetMfa',
      'mfaSettings',
      'updateCommunicationPreferences',
      'sendStatusEmail',
      'dashboard',
   ];

   public function dashboard()
   {
      abort_unless((int) auth()->id() === (int) $this->id, 403);
      abort_unless(request()->isMethod('GET'), 405);
      $input = request()->validate(['section' => 'required|in:todos,objectives,performance,risks,processes']);

      return response()->json(
         (new \Ledningssystemet\Ledningssystemet\Support\UserDashboard($this))->data($input['section'])
      )->header('Cache-Control', 'no-store');
   }
  
   /** Allowed filters for CRUD listing, including the user search and custom-property filters. */
   public static function getAllowedFilters(): array
   {
      $filters = [
         \Spatie\QueryBuilder\AllowedFilter::exact('id'),
         \Spatie\QueryBuilder\AllowedFilter::partial('name'),
         \Spatie\QueryBuilder\AllowedFilter::partial('email'),
         \Spatie\QueryBuilder\AllowedFilter::exact('enabled'),
         \Spatie\QueryBuilder\AllowedFilter::partial('created_at'),
         \Spatie\QueryBuilder\AllowedFilter::partial('updated_at'),
         \Spatie\QueryBuilder\AllowedFilter::partial('external_id'),
         \Spatie\QueryBuilder\AllowedFilter::partial('title'),
         \Spatie\QueryBuilder\AllowedFilter::exact('manager_user_id'),
         \Spatie\QueryBuilder\AllowedFilter::partial('last_login_at'),
         \Spatie\QueryBuilder\AllowedFilter::callback('name_or_email', static function (Builder $query, $value) {
            $searches = array_values(array_filter(
               is_array($value) ? $value : [$value],
               static fn ($search) => trim((string) $search) !== ''
            ));

            if ($searches === []) {
               return;
            }

            $query->where(static function (Builder $query) use ($searches) {
               foreach ($searches as $search) {
                  $search = (string) $search;
                  $query->orWhere(static function (Builder $query) use ($search) {
                     $query->where('name', 'LIKE', '%'.$search.'%')
                        ->orWhere('email', 'LIKE', '%'.$search.'%');
                  });
               }
            });
         }),
      ];

      foreach (static::getCustomProperties() as $property) {
         if (in_array($property->type, ['string', 'textarea'], true)) {
            continue;
         }

         $propertyId = $property->id;
         $propertyType = $property->type;
         $filters[] = \Spatie\QueryBuilder\AllowedFilter::callback(
            'customproperty_'.$propertyId,
            static function (Builder $query, $value) use ($propertyId, $propertyType) {
               $values = is_array($value) ? $value : (is_string($value) ? explode(',', $value) : [$value]);
               $jsonValues = [];

               foreach ($values as $option) {
                  if (! is_scalar($option) || $option === '') {
                     continue;
                  }

                  if ($propertyType === 'boolean' && in_array($option, [true, false, 1, 0, '1', '0', 'true', 'false'], true)) {
                     $boolean = in_array($option, [true, 1, '1', 'true'], true);
                     foreach ([$boolean, (int) $boolean, (string) (int) $boolean] as $representation) {
                        $jsonValues[] = json_encode($representation, JSON_THROW_ON_ERROR);
                     }
                     continue;
                  }

                  $option = (string) $option;
                  $jsonValues[] = json_encode($option, JSON_THROW_ON_ERROR);
                  if ($propertyType !== 'boolean' && ctype_digit($option)) {
                     $integer = filter_var(ltrim($option, '0') ?: '0', FILTER_VALIDATE_INT);
                     if ($integer !== false) {
                        $jsonValues[] = json_encode($integer, JSON_THROW_ON_ERROR);
                     }
                  }
               }

               if ($jsonValues === []) {
                  return;
               }

               $query->whereHas('int_custom_properties', static function (Builder $query) use ($propertyId, $jsonValues) {
                  $query->where('custom_properties.id', $propertyId)
                     ->whereIn('custom_property_object.value', $jsonValues);
               });
            }
         );
      }

      return $filters;
   }

   /**
    * Validation rules
    *
    * @var array<int, string>
    */
   public function getModelValidationData(): array
   {
      return array_merge($this->toArray(), ['password' => $this->password]);
   }

   public function getValidationRules()
   {
      return [
         'name' => ['required'],
         'email' => ['required', 'email', Rule::unique('users')->ignore($this->id)],
         'manager_user_id' => 'nullable|exists:users,id',
      ];
   }
   

   /**
    * The departments that belong to the user.
    */
   public function int_departments() : BelongsToMany
   {
       return $this->belongsToMany(Department::class);
   }
  
   /**
    * The roles that belong to the user.
    */
   public function int_roles() : BelongsToMany
   {
       return $this->belongsToMany(Role::class);
   }
   
   /**
     * Get notification channels
     */
   public function int_user_notification_channels() : HasMany
   {
      return $this->hasMany(UserNotificationChannel::class);
   }

   public function trustedDevices() : HasMany
   {
      return $this->hasMany(TrustedDevice::class);
   }
   
   /**
     * Get user risk acceptance level
     */
   public function risklevel()
   {
      $risklevel = null;
      foreach($this->int_access_groups()->rightJoin('risk_levels', 'access_groups.risk_level_id', '=', 'risk_levels.id')->select('risk_levels.id', 'risk_levels.ordinal')->get() as $obj)
      {
         if((null == $risklevel) ||
            ($risklevel->ordinal < $obj->ordinal))
            $risklevel = $obj;
      }

      return (null == $risklevel) ? null : RiskLevel::findOrFail($risklevel->id);
   }
   
   public const STATUS_EMAIL_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

   /**
    * Default e-mail notification settings: status mail on mondays only.
    */
   public static function defaultEmailNotificationSettings(): array
   {
      $statusEmail = [];
      foreach (self::STATUS_EMAIL_DAYS as $day)
         $statusEmail[$day] = 'monday' === $day;

      return ['status_email' => $statusEmail];
   }

   /**
    * Normalize e-mail notification settings on top of $base. Invalid values are
    * rejected when $strict, otherwise the base value is kept.
    */
   protected static function normalizeEmailNotificationSettings($value, array $base, bool $strict): array
   {
      if (is_string($value))
         $value = json_decode($value, true);

      $statusEmail = is_array($value) ? ($value['status_email'] ?? null) : null;
      if (null !== $statusEmail && !is_array($statusEmail) && $strict)
         throw \Illuminate\Validation\ValidationException::withMessages([
            'email_notification_settings.status_email' => __('validation.array', ['attribute' => 'status_email']),
         ]);

      foreach (self::STATUS_EMAIL_DAYS as $day) {
         if (!is_array($statusEmail) || !array_key_exists($day, $statusEmail))
            continue;

         $enabled = is_scalar($statusEmail[$day]) ? filter_var($statusEmail[$day], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) : null;
         if (null === $enabled) {
            if ($strict)
               throw \Illuminate\Validation\ValidationException::withMessages([
                  'email_notification_settings.status_email.'.$day => __('validation.boolean', ['attribute' => $day]),
               ]);
            continue;
         }

         $base['status_email'][$day] = $enabled;
      }

      return $base;
   }

   public function getEmailNotificationSettingsAttribute($value): array
   {
      return self::normalizeEmailNotificationSettings($value, self::defaultEmailNotificationSettings(), false);
   }

   /**
    * Partial settings are merged into the current settings.
    */
   public function setEmailNotificationSettingsAttribute($value): void
   {
      $current = $this->getEmailNotificationSettingsAttribute($this->attributes['email_notification_settings'] ?? null);

      $this->attributes['email_notification_settings'] = json_encode(
         self::normalizeEmailNotificationSettings($value, $current, true)
      );
   }

   /**
    * Weekdays on which the user receives status e-mail, as a list of day names.
    */
   public function getStatusEmailDaysAttribute(): array
   {
      return array_keys(array_filter($this->email_notification_settings['status_email']));
   }

   /**
    * Accepts a list (or comma-separated string) of day names; unlisted days are disabled.
    */
   public function setStatusEmailDaysAttribute($value): void
   {
      if (null === $value || '' === $value)
         $value = [];
      elseif (is_string($value))
         $value = explode(',', $value);

      if (!is_array($value))
         throw \Illuminate\Validation\ValidationException::withMessages([
            'status_email_days' => __('validation.array', ['attribute' => 'status_email_days']),
         ]);

      $days = array_map(static fn ($day) => is_scalar($day) ? strtolower(trim((string) $day)) : '', $value);
      $invalid = array_diff($days, self::STATUS_EMAIL_DAYS);
      if ([] !== $invalid)
         throw \Illuminate\Validation\ValidationException::withMessages([
            'status_email_days' => __('validation.in', ['attribute' => 'status_email_days']),
         ]);

      $settings = [];
      foreach (self::STATUS_EMAIL_DAYS as $day)
         $settings[$day] = in_array($day, $days, true);

      $this->email_notification_settings = ['status_email' => $settings];
   }

   /**
    * Get user status e-mail weekday preferences
    */
   public function getUserCommunicationPreferences()
   {
      return $this->email_notification_settings['status_email'];
   }
   

   /**
    * Set user status e-mail weekday preferences
    */
   public function setUserCommunicationPreferences($usersettings)
   {
      $this->email_notification_settings = ['status_email' => $usersettings];
      $this->save();

      return $this->getUserCommunicationPreferences();
   }  

   public function updateCommunicationPreferences()
   {
      abort_unless(request()->isMethod('POST'), 405);
      abort_unless((int) request()->user()?->id === (int) $this->id, 403);
      $input = request()->validate(['days' => 'present|array', 'days.*' => 'string|in:'.implode(',', self::STATUS_EMAIL_DAYS)]);
      $this->status_email_days = $input['days'];
      $this->save();

      return response()->json(['days' => $this->status_email_days])->header('Cache-Control', 'no-store');
   }

   public function mfaSettings()
   {
      return app(\Ledningssystemet\Ledningssystemet\Support\MfaSettings::class)->handle($this, request());
   }


   /**
    * Issue a new API token
    */
   public function issuetoken(){
      if(request()->user()->cannot('create', \Ledningssystemet\Ledningssystemet\Models\PersonalAccessToken::class))
         abort(403);
      
      return $this->createToken(request()->input('name', date("Y-m-d H:i:s")));

   }      
   
   /**
    * Get a list of all reporting users
    */
   public function int_reporting_users($depth=null) {
      $retval = [];
      if(1 > $this->id)
         return $retval;

      foreach(User::where('manager_user_id', $this->id)->get() as $obj)
      {
         $retval[$obj->id] = $obj;
         if((null === $depth) || ($depth > 0))
         {
            foreach($obj->int_reporting_users((null === $depth) ? null : $depth-1) as $subobj)
               $retval[$subobj->id] = $subobj;
         }
      }

      return $retval;
   }

   /**
    * Get a list of potential managers (i.e. without causing circular reference)
    */
   public function int_potential_managers() {
      $reports = $this->int_reporting_users();

      $retval = [];
      foreach(User::get() as $obj)
      {
         if(($obj->id != $this->id) && !array_key_exists($obj->id, $reports))
            $retval[$obj->id] = $obj;
      }

      return $retval;
   }
   
   /**
    * Get manager object
    */
   public function int_manager() : BelongsTo
   {
      return $this->belongsTo(User::class, 'manager_user_id');
   }
   
   
   
   /**
    * Get all user qualifications necessary for role, including information on evaluation
    */
   public function int_mandatory_qualifications()
   {
      return(Qualification::where('role_user.user_id', $this->id)
         ->join('qualification_role', 'qualification_role.qualification_id', '=', 'qualifications.id')
         ->join('role_user', 'role_user.role_id', '=', 'qualification_role.role_id')
         ->leftJoin('qualification_user', function (\Illuminate\Database\Query\JoinClause $join) {
            $join->on('qualification_user.qualification_id', '=', 'qualifications.id')
                  ->on('qualification_user.user_id', '=', 'role_user.user_id');
         })
         ->select('qualifications.*', 'qualification_user.*')
         ->distinct()
      );
   }
    
   /**
    * Get all user qualifications achieved
    */
   public function int_qualifications()
   {
      return (Qualification::where('qualification_user.user_id', $this->id)
            ->rightJoin('qualification_user', 'qualification_user.qualification_id', '=', 'qualifications.id')
            ->select('qualification_user.*', 'qualifications.name'));      
   }
   

   public static function createFromEmployee($user)
   {
      $destination = new User();
      $sourceReflection = new \ReflectionObject($user);
      $destinationReflection = new \ReflectionObject($destination);
      $sourceProperties = $sourceReflection->getProperties();
      foreach ($sourceProperties as $sourceProperty) {
         $sourceProperty->setAccessible(true);
         $name = $sourceProperty->getName();
         $value = $sourceProperty->getValue($user);
         if ($destinationReflection->hasProperty($name)) {
             $propDest = $destinationReflection->getProperty($name);
             $propDest->setAccessible(true);
             $propDest->setValue($destination,$value);
         } else {
             $destination->$name = $value;
         }
      }
      return $destination;
   }

   public function int_access_groups(): MorphToMany
   {
      return $this->morphToMany(AccessGroup::class, 'model', 'access_group_user');
   }

   public function hasPermissionTo($permission, ?string $guardName = null): bool
   {
      return $this->hasSuperadminAccess()
         || $this->hasPermissionToWithoutSuperadmin($permission, $guardName);
   }

   private function hasSuperadminAccess(): bool
   {
      return $this->int_access_groups()
         ->whereHas('permissions', function (Builder $query) {
            $query->where('permissions.name', 'superadmin.edit')
               ->where('permissions.guard_name', AccessGroup::SHARED_GUARD);
         })
         ->exists();
   }


   /**
    * Re-assign objects associated with this department
    */
   public function reassign()
   {
      if(auth()->user()->cannot('update', $this))
         abort(403);

      if(request()->has('activities') && ($this->id != request()->input('activities')))
         DB::table('activities')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('activities') ]);

      if(request()->has('agreements') && ($this->id != request()->input('agreements')))
         DB::table('agreements')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('agreements') ]);

      if(request()->has('assets') && ($this->id != request()->input('assets')))
         DB::table('assets')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('assets') ]);

      if(request()->has('controls') && ($this->id != request()->input('controls')))
         DB::table('controls')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('controls') ]);

      if(request()->has('control_actions') && ($this->id != request()->input('control_actions')))
         DB::table('control_actions')->where('responsible_id', $this->id)->update(['responsible_id' => request()->input('control_actions') ]);

      if(request()->has('customers') && ($this->id != request()->input('customers')))
         DB::table('customers')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('customers') ]);

      if(request()->has('findings') && ($this->id != request()->input('findings')))
         DB::table('findings')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('findings') ]);

      if(request()->has('incidents') && ($this->id != request()->input('incidents')))
         DB::table('incidents')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('incidents') ]);

      if(request()->has('information_types') && ($this->id != request()->input('information_types')))
         DB::table('information_types')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('information_types') ]);

      if(request()->has('objectives') && ($this->id != request()->input('objectives')))
         DB::table('objectives')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('objectives') ]);

      if(request()->has('processes') && ($this->id != request()->input('processes')))
         DB::table('processes')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('processes') ]);

      if(request()->has('process_performance_metrics') && ($this->id != request()->input('process_performance_metrics')))
         DB::table('process_performance_metrics')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('process_performance_metrics') ]);

      if(request()->has('projects') && ($this->id != request()->input('projects')))
         DB::table('projects')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('projects') ]);

      if(request()->has('project_activities') && ($this->id != request()->input('project_activities')))
         DB::table('project_activities')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('project_activities') ]);

      if(request()->has('risks') && ($this->id != request()->input('risks')))
         DB::table('risks')->where('riskowner_id', $this->id)->update(['riskowner_id' => request()->input('risks') ]);

      if(request()->has('suppliers') && ($this->id != request()->input('suppliers')))
         DB::table('suppliers')->where('responsible_user_id', $this->id)->update(['responsible_user_id' => request()->input('suppliers') ]);
      
      return "";
   }
   
   /**
    * Send password reset link
    */
   public function resetpasssword()
   {
      // Ensure this is valid and enabled user before sending password reset link
      if(!$this || !$this->enabled || $this->id < 1)
         abort(400);

      \Illuminate\Support\Facades\Log::info('Password reset requested for '.$this->email.' using mailer '.config('mail.default'));
      $status = \Illuminate\Support\Facades\Password::broker()->sendResetLink(['email' => $this->email]);

      if('passwords.sent' !== $status) {
         \Illuminate\Support\Facades\Log::warning('Password reset link could not be sent for '.$this->email.': '.$status);
         abort(400, __($status));
      }

      return "";
   }

   public function resetMfa()
   {
      abort_unless(request()->isMethod('POST'), 405);
      abort_unless(request()->user()?->hasAnyPermission(['systemadministrator.edit']), 403);
      \Illuminate\Support\Facades\Gate::authorize('update', $this);

      DB::transaction(function () {
         app(\Laravel\Fortify\Actions\DisableTwoFactorAuthentication::class)($this);
         $this->trustedDevices()->delete();
      });

      Log::info('MFA configuration reset', ['actor_id' => request()->user()->getKey(), 'user_id' => $this->getKey()]);

      return response()->json(['mfa_status' => $this->mfa_status])->header('Cache-Control', 'no-store');
   }

   /**
    * Send the status e-mail to this user regardless of the user's weekday preferences.
    * May be called from the console, by a system administrator or by the user itself.
    *
    * @param array{sections: array, dueItems: array}|null $content Precalculated content from getStatusEmailContent()
    */
   public function sendStatusEmail(?array $content = null)
   {
      $actor = auth()->user();
      if ($actor ? ((int) $actor->id !== (int) $this->id && !$actor->hasAnyPermission(['systemadministrator.edit'])) : !app()->runningInConsole())
         abort(403);

      $content ??= $this->getStatusEmailContent();

      \Illuminate\Support\Facades\Mail::to($this->email)->send(
         new \Ledningssystemet\Ledningssystemet\Mail\StatusOverview($this, $content['sections'], $content['dueItems'])
      );

      return "";
   }

   /**
    * Collect the content of the status e-mail for this user.
    *
    * @return array{sections: array<string, array>, dueItems: array<int, array{level: string, text: string}>}
    */
   public function getStatusEmailContent(): array
   {
      return [
         'sections' => $this->getStatusEmailSections(),
         'dueItems' => $this->getStatusEmailDueItems(),
      ];
   }

   /**
    * Collect status issues for the user, grouped by section header.
    * Sections without issues are omitted.
    *
    * @return array<string, array>
    */
   private function getStatusEmailSections(): array
   {
      $sectionModels = [
         'Projects' => [
            Project::class,
            ProjectActivity::class,
         ],
         'Inventory' => [
            RequirementSource::class,
            Process::class,
            InformationType::class,
            Asset::class,
            Customer::class,
            Supplier::class,
            Agreement::class,
            Control::class,
            ProcessSustainabilityAspect::class,
            Chemical::class,
         ],
         'Assess and mitigate' => [
            Project::class,
            Risk::class,
            ComplianceEvaluation::class,
            Finding::class,
            Incident::class,
            ControlAction::class,
         ],
         'Measure and improve' => [
            ProcessPerformanceMetric::class,
            Objective::class,
         ],
         'Employee management' => [
            Employee::class,
            EmployeeRole::class,
            Competence::class,
         ],
         'Coordination' => [
            Activity::class,
            LibraryDocument::class,
         ],
         'Application settings' => [
            Site::class,
            Department::class,
            Role::class,
         ],
      ];

      $sections = [];
      foreach ($sectionModels as $header => $models) {
         $issues = [];
         foreach ($models as $model) {
            if (method_exists($model, 'getItemsStatus'))
               $issues = array_merge($issues, $model::getItemsStatus(null, $this, true));
         }
         if (0 < count($issues)) {
            $sections[$header] = $issues;
         }
      }

      return $sections;
   }

   /**
    * Collect overdue or near due activities and control actions for the user.
    *
    * @return array<int, array{level: string, text: string}>
    */
   private function getStatusEmailDueItems(): array
   {
      $limit = date("Y-m-d", strtotime("+7 DAYS"));
      $objects = Activity::where('responsible_user_id', $this->id)->whereNull('completed_at')->where('due', '<', $limit)->orderBy('due')->get()
         ->concat(ControlAction::where('responsible_id', $this->id)->whereNull('finished_at')->where('due', '<', $limit)->orderBy('due')->get());

      $items = [];
      foreach ($objects as $obj) {
         $items[] = [
            'level' => strtotime($obj->due . ' 23:59:59') < time() ? 'danger' : 'info',
            'text' => $obj::getPrettyName() . ' ' . $obj->name . ', ' . __("due") . ' ' . $obj->due,
         ];
      }

      return $items;
   }
}
