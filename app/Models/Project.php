<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Illuminate\Database\Eloquent\Model;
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
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Ledningssystemet\Ledningssystemet\Traits\HasTags;
use Ledningssystemet\Ledningssystemet\Traits\HasMessages;
use Ledningssystemet\Ledningssystemet\Http\Controllers\UserNotificationController;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Query\JoinClause;
use Ledningssystemet\Ledningssystemet\Models\Concerns\DefersRelationAttributeSync;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;

class Project extends Model
{
   use DefersRelationAttributeSync, HasTags, HasMessages;

   public static function getPrettyName($plural = false){ if($plural) { return __("Projects"); } else { return __("Project"); }}

   public static function getAllowedFilters(): array
   {
      return [
         AllowedFilter::exact('id'),
         AllowedFilter::partial('name'),
         AllowedFilter::partial('description'),
         AllowedFilter::exact('responsible_user_id'),
         AllowedFilter::partial('created_at'),
         AllowedFilter::partial('updated_at'),
         AllowedFilter::partial('archived_at'),
         AllowedFilter::partial('start_date'),
         AllowedFilter::partial('end_date'),
         AllowedFilter::exact('project_type_id'),
         AllowedFilter::callback('name_or_description', static function (Builder $query, $value) {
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
                        ->orWhere('description', 'LIKE', '%'.$search.'%');
                  });
               }
            });
         }),
         AllowedFilter::callback('archive_filter', static function (Builder $query, $value) {
            $states = array_map(
               static fn ($state) => strtolower(trim((string) $state)),
               is_array($value) ? $value : explode(',', (string) $value)
            );
            $archived = in_array('true', $states, true) || in_array('1', $states, true);
            $active = in_array('false', $states, true) || in_array('0', $states, true);

            if ($archived === $active) {
               return;
            }

            $archived ? $query->whereNotNull('archived_at') : $query->whereNull('archived_at');
         }),
      ];
   }

   public static function getAllowedSorts(): array
   {
      return [
         AllowedSort::field('id'),
         AllowedSort::field('name'),
         AllowedSort::field('description'),
         AllowedSort::field('responsible_user_id'),
         AllowedSort::field('created_at'),
         AllowedSort::field('updated_at'),
         AllowedSort::field('archived_at'),
         AllowedSort::field('start_date'),
         AllowedSort::field('end_date'),
         AllowedSort::field('project_type_id'),
         AllowedSort::callback('responsible_user_name', static function (Builder $query, bool $descending) {
            $responsibleUserId = $query->getModel()->qualifyColumn('responsible_user_id');
            $query->orderBy(
               User::query()->select('name')->whereColumn('users.id', $responsibleUserId),
               $descending ? 'desc' : 'asc'
            );
         }),
      ];
   }

   /* Retrieve status for the entire collection of objects */
   public static function getItemsStatus($department = null, $user = null, $personalOnly = false)
   {
      return app(\Ledningssystemet\Ledningssystemet\Support\Hooks\HookRegistry::class)->around(
         static::class . '::getItemsStatus',
         static fn () => static::getItemsStatusWithoutHooks($department, $user, $personalOnly),
         $department,
         $user,
         $personalOnly
      );
   }

   protected static function getItemsStatusWithoutHooks($department = null, $user = null, $personalOnly = false)
   {
      $retval = [];

      // If a department is specified, return an empty array as projects are not department-specific
      if(null !== $department)
         return $retval;

      // If no user is selected, then we cannot derive projects where the user is a member
      if(null === $user)
         return $retval;

      $query = self::query()->where('responsible_user_id', $user->id);

      // Calculate the number of projects that have the (optional) end_date being passed but the project is not yet archived
      $count = $query->whereNotNull('end_date')
                           ->where('end_date', '<', date("Y-m-d"))
                           ->whereNull('archived_at')
                           ->count();
      if($count)
         $retval[] = ['level' => 'warning', 'count' => $count, 'text' => self::getPrettyName($count > 1).' '.__("overdue"), 'url' => url()->query('/app/projects')];

      return $retval;
   }

   /**
    * Bootstrap any application services.
    *
    * @return void
    */
   public static function boot()
   {
      parent::boot();
      
      static::saving(function ($model) {
         $model->name = trim((string) $model->name);
         if (!$model->exists && !$model->start_date)
            $model->start_date = date("Y-m-d");
      });

      static::updating(function ($model): void {
         if (!$model->isDirty('responsible_user_id') || null === $model->responsible_user_id)
            return;

         Validator::make(
            ['responsible_user_id' => $model->responsible_user_id],
            ['responsible_user_id' => [
               'required',
               'integer',
               Rule::exists('project_user', 'user_id')->where('project_id', $model->id),
            ]]
         )->validate();
      });
      
      static::created(function ($model) {
         if (null != $model->responsible_user_id)
            $model->int_users()->syncWithoutDetaching([$model->responsible_user_id => ['readonly' => false]]);

         // If based on template, create risks
         if(null != $model->project_type_id)
         {
            foreach(ProjectTypeRiskTemplate::where('project_type_id', $model->project_type_id)->get() as $templateObj)
            {
               ProjectRisk::createFromProjectTemplate($model, $templateObj);

            }
         }

         // If based on template, create activities
         if(null != $model->project_type_id)
         {
            foreach(ProjectTypeActivity::where('project_type_id', $model->project_type_id)->get() as $templateObj)
            {
               ProjectActivity::createFromProjectTemplate($model, $templateObj);
            }
         }
      });

      static::updated(function ($model): void {
         if (!$model->wasChanged('responsible_user_id'))
            return;

         if (null != $model->responsible_user_id)
            $model->int_users()->updateExistingPivot($model->responsible_user_id, ['readonly' => false]);
      });

      static::deleting(function ($model) {
         // Ensure that the project is archived before allowing deletion
         if(null == $model->archived_at)
            abort(400, __("A project must be archived before it can be deleted"));
      });

      static::deleted(function ($model) {
         File::where('object_type', $model->getMorphClass())
            ->where('object_id', $model->id)
            ->delete();
      });
   }
   
   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'status',
      'users',
      'responsible_user_name',
      'riskcount',
      'riskdistribution',
      'maxrisklevel',
   ];

   public function getAccessAttribute($user = null)
   {
      if(null == $user)
         $user = auth()->user();

      if(null == $user)
         return null;

      return [
         'create' => $user->can('create', $this),
         'read' => $user->can('view', $this),
         'update' => $user->can('update', $this),
         'delete' => $user->can('delete', $this),
         'write' => $this->canWrite($user),
         'manageparticipants' => $this->responsible_user_id == $user->id
            || $user->hasPermissionTo('systemadministrator.edit'),
      ];
   }

   public function canWrite(User $user): bool
   {
      if ($this->responsible_user_id == $user->id)
         return true;

      return $this->int_users()->where('users.id', $user->id)->wherePivot('readonly', false)->exists();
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
      if($this->archived_at)
         return ['icon' => 'inventory_2', 'level' => 'info', 'text' => ''];

      // Derive status from risks
      $maxlevel = 'info';
      foreach($this->int_risks as $risk)
      {
         $riskstatus = $risk->status;
         if($riskstatus)
         {
            if($riskstatus['level'] == 'danger')
            {
               $maxlevel = 'danger';
               break;
            }
            elseif($riskstatus['level'] == 'warning')
            {
               $maxlevel = 'warning';
            }
         }
      }
      if($maxlevel != 'info')
         return ['icon' => 'error', 'level' => 'danger', 'text' => __("There are risks that needs attention")];

      return [ 'icon' => 'pending_actions', 'level' => 'info', 'text' => '' ];
   }

   public function getUsersAttribute()
   {
      $retval = [];
      foreach($this->int_users as $obj)
         $retval[] = array('id' => $obj->id, 'name' => $obj->name, 'readonly' => (bool) $obj->pivot->readonly);
      return $retval;
   }

   public function getResponsibleUserNameAttribute(): ?string
   {
      return $this->int_responsible_user?->name;
   }
   
   public function updateparticipants(): void
   {
      $user = request()->user();
      if ($user->id != $this->responsible_user_id
         && !$user->hasPermissionTo('systemadministrator.edit'))
         abort(403);

      $data = Validator::make(request()->all(), [
         'users' => 'present|array',
         'users.*.id' => ['required', 'integer', 'distinct', 'exists:users,id', Rule::notIn([$this->responsible_user_id])],
         'users.*.readonly' => 'required|boolean',
      ])->validate();

      $participants = [];
      foreach ($data['users'] as $participant)
         $participants[$participant['id']] = ['readonly' => (bool) $participant['readonly']];

      $participants[$this->responsible_user_id] = ['readonly' => false];

      DB::transaction(function () use ($participants): void {
         $this->int_users()->sync($participants);
         $this->touch();
         ActivityLog::addMessage(__("Project participants were updated"), $this);
      });
      $this->unsetRelation('int_users');
   }

   public function getRiskcountAttribute()
   {
      return $this->int_risks()->count();
   }

   public function getRiskdistributionAttribute(){
      return Cache::rememberForever('Project.riskdistribution.'.$this->id, function() {
         $riskdistribution = [];

         foreach ($this
                     ->int_risks()->whereNotNull('assessed_at')
                     ->join('risk_level_mappings', function (JoinClause $join) {
                        $join
                           ->on('risk_level_mappings.probability_level_id', '=', 'project_risks.probability_id')
                           ->on('risk_level_mappings.consequence_level_id', '=', 'project_risks.consequence_id');
                     })
                     ->join('risk_levels', 'risk_levels.id', '=', 'risk_level_mappings.risk_level_id')
                     ->groupBy(['risk_level_mappings.probability_level_id', 'risk_level_mappings.consequence_level_id', 'risk_levels.id', 'risk_levels.ordinal', 'risk_levels.color', 'risk_levels.name'])
                     ->selectRaw('risk_level_mappings.probability_level_id, risk_level_mappings.consequence_level_id,risk_levels.id AS risk_level_id,risk_levels.ordinal,risk_levels.color,risk_levels.name AS risk_level_name,count(*) as riskcount')
                     ->get() as $obj)
            $riskdistribution[$obj->probability_level_id][$obj->consequence_level_id] = ['risk_level_id' => $obj->risk_level_id, 'count' => $obj->riskcount, 'color' => $obj->color, 'name' => $obj->risk_level_name, 'ordinal' => $obj->ordinal];

         return $riskdistribution;
      });
   }

   public function getMaxrisklevelAttribute(){
      $highestRisk = $this
                        ->int_risks()->whereNotNull('assessed_at')
                        ->join('risk_level_mappings', function (JoinClause $join) {
                           $join
                              ->on('risk_level_mappings.probability_level_id', '=', 'project_risks.probability_id')
                              ->on('risk_level_mappings.consequence_level_id', '=', 'project_risks.consequence_id');
                        })
                        ->join('risk_levels', 'risk_levels.id', '=', 'risk_level_mappings.risk_level_id')
                        ->orderBy('risk_levels.ordinal', 'desc')
                        ->select('risk_levels.*')
                        ->first();

      if(null == $highestRisk)
         return null;

      return array(
         'id' => $highestRisk->id,
         'name' => $highestRisk->name,
         'color' => $highestRisk->color,
         'ordinal' => $highestRisk->ordinal,
      );
   }

   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'name',
      'description',
      'responsible_user_id',
      'responsible_user_name',
      'created_at',
      'updated_at',
      'archived_at',
      'start_date',
      'end_date',
      'users',
      'project_type_id',
      'status',
      'riskcount',
      'riskdistribution',
      'maxrisklevel',
   ];

   
   
   /**
    * The attributes that are mass assignable.
    *
    * @var array<int, string>
    */
   protected $fillable = [
      'name',
      'description',
      'responsible_user_id',
      'start_date',
      'end_date',
      'project_type_id',
   ];


   /**
    * The attributes that should be cast.
    *
    * @var array<string, string>
    */
   protected $casts = [
   ];
   
   /**
    * The public actions available
    */
   public $actions = [
      'archive',
      'unarchive',
      'updateparticipants',
      'deleteproject',
      'meetingagenda',
   ];
   

   public function scopeVisibleTo(Builder $query, User $user): Builder
   {
      $query->with('int_responsible_user:id,name');

      if ($user->hasAnyPermission(['superadmin.edit'])) {
         return $query;
      }

      return $query->where(function (Builder $query) use ($user) {
         $query->where('responsible_user_id', $user->id)
            ->orWhereHas('int_users', function (Builder $query) use ($user) {
               $query->where('users.id', $user->id);
            });
      });
   }

   public function getAuthorizationFields(): array
   {
      return ['id', 'responsible_user_id'];
   }
   
    
   /**
    * Validation rules
    *
    * @var array<int, string>
    */
   public function getValidationRules()
   {
      return [
         'name' => 'required',
         'description' => 'nullable|string',
         'responsible_user_id' => 'required|exists:Ledningssystemet\Ledningssystemet\Models\User,id',
         'project_type_id' => 'nullable|exists:Ledningssystemet\Ledningssystemet\Models\ProjectType,id',
         'start_date' => 'required|date',
         'end_date' => 'nullable|date|after_or_equal:start_date',
      ];
   }

    /**
     * Get the users
     */
   public function int_users() : BelongsToMany
   {
       return $this->belongsToMany(User::class)->withPivot('readonly');
   }   

   public function int_responsible_user() : BelongsTo
   {
       return $this->belongsTo(User::class, 'responsible_user_id');
   }
   
    /**
     * Get the risks associated with this project
     */
   public function int_risks() : HasMany
   {
       return $this->hasMany(ProjectRisk::class, 'project_id');
   }   

   public function int_activities() : HasMany
   {
       return $this->hasMany(ProjectActivity::class, 'project_id');
   }

   public function int_work_packages() : HasMany
   {
       return $this->hasMany(ProjectWorkPackage::class, 'project_id');
   }

   public function int_meetings() : HasMany
   {
       return $this->hasMany(ProjectMeeting::class, 'project_id');
   }

   public function meetingagenda(): array
   {
       abort_unless(auth()->user()->can('view', $this), 403);
       $data = Validator::make(request()->all(), [
           'date' => 'required|date_format:Y-m-d',
           'project_meeting_agenda_template_id' => 'nullable|integer|min:1',
       ])->validate();

       return \Ledningssystemet\Ledningssystemet\Support\ProjectMeetingAgenda::forProject($this, $data['date'], isset($data['project_meeting_agenda_template_id']) ? (int) $data['project_meeting_agenda_template_id'] : null);
   }

   public function int_project_type() : BelongsTo
   {
       return $this->belongsTo(ProjectType::class, 'project_type_id');
   }
   
   /**
    * Archive
    */
   public function archive()
   {
      // Ensure correct authorization
      if(!request()->user()->can('update', $this))
         abort(403);
      
      // Ensure project is not already archived
      if(null != $this->archived_at)
         abort(400, __("This project is already archived"));
      
      // Ensure all risks are assessed and that there are no remaining activities to be performed
      foreach($this->int_risks as $risk)
      {
         if(null == $risk->assessed_at)
            abort(400, __("There are risks that has not been assessed"));
      }
      if ($this->int_activities()->whereNull('completed_at')->exists())
         abort(400, __("There are un-finished project activities that needs to be completed before the project can be archived"));
      
      $this->archived_at = date("Y-m-d H:i:s");
      $this->save();
   }

   /**
    * Un-archive
    */
   public function unarchive()
   {
      // Ensure correct authorization
      if(!request()->user()->can('update', $this))
         abort(403);
      
      // Ensure project is archived
      if(null == $this->archived_at)
         abort(400, __("This project is not archived"));
      
      $this->archived_at = null;
      $this->save();
   }
}
