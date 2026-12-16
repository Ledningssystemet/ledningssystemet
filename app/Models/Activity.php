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
use Illuminate\Validation\Rule;
use Ledningssystemet\Ledningssystemet\Traits\HasMessages;
use Ledningssystemet\Ledningssystemet\Traits\HasNotifications;

class Activity extends Model
{
   use HasMessages, HasNotifications;
   
   public static function getPrettyName($plural = false){ if($plural) { return __("Activities"); } else { return __("Activity"); }}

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
      
      if(null != $department)
         return [];
      
      $count = Activity::whereNull('responsible_user_id')->count();
      if(!$personalOnly && (null != auth()->user()) && auth()->user()->hasAnyPermission(['appsettings.edit']) && ($count > 0))
         $retval[] = ['level' => 'danger', 'count' => $count, 'text' => Activity::getPrettyName($count > 1).' '.__("without assignment"), 'url' => ((($user != null) && $user->can('index',  get_called_class())) || (($user == null) && (null != auth()->user()) && (auth()->user()->can('index', get_called_class())))) ? url()->query('/management/activities') : null, 'personal' => false];
      
      
      if($user)
      {
         $count = Activity::whereNull('completed_at')->where('responsible_user_id', $user->id)->where('due', '<', date("Y-m-d"))->count();
         if(0 < $count)
            $retval[] = ['level' => 'danger', 'count' => $count, 'text' => __("Overdue").' '.strtolower(Activity::getPrettyName($count > 1)), 'url' => ((($user != null) && $user->can('index',  get_called_class())) || (($user == null) && (null != auth()->user()) && (auth()->user()->can('index', get_called_class())))) ? url()->query('/management/activities') : null, 'personal' => true];

         $count = Activity::whereNull('completed_at')->where('responsible_user_id', $user->id)->where('due', '>=', date("Y-m-d"))->count();
         if(0 < $count)
            $retval[] = ['level' => 'info', 'count' => $count, 'text' => __("Pending").' '.strtolower(Activity::getPrettyName($count > 1)), 'url' => ((($user != null) && $user->can('index',  get_called_class())) || (($user == null) && (null != auth()->user()) && (auth()->user()->can('index', get_called_class())))) ? url()->query('/management/activities') : null, 'personal' => true];
      }
      else
      {
         $count = Activity::whereNull('completed_at')->where('due', '<', date("Y-m-d"))->count();
         if(0 < $count)
            $retval[] = ['level' => 'warning', 'count' => $count, 'text' => __("Overdue").' '.strtolower(Activity::getPrettyName($count > 1)), 'url' => ((($user != null) && $user->can('index',  get_called_class())) || (($user == null) && (null != auth()->user()) && (auth()->user()->can('index', get_called_class())))) ? url()->query('/management/activities') : null, 'personal' => false];

         $count = Activity::whereNull('completed_at')->where('due', '>=', date("Y-m-d"))->count();
         if(0 < $count)
            $retval[] = ['level' => 'info', 'count' => $count, 'text' => __("Pending").' '.strtolower(Activity::getPrettyName($count > 1)), 'url' => ((($user != null) && $user->can('index',  get_called_class())) || (($user == null) && (null != auth()->user()) && (auth()->user()->can('index', get_called_class())))) ? url()->query('/management/activities') : null, 'personal' => false];
      }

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

      static::creating(function ($model) {
         abort(400, __("New activities cannot be created anymore. Please create a new project instead and add activities to that project."));
      });

      static::saving(function ($model) {
         $user = auth()->user();
         $originalProjectId = $model->getOriginal('project_id');
         if (!$model->project_id) {
            if ($user && $originalProjectId) {
               $originalProject = Project::find($originalProjectId);
               if ($originalProject && !$user->can('update', $originalProject))
                  abort(403);
            }
            return;
         }

         $project = $model->int_project;
         if (!$project)
            abort(404);

         if ($user && !$user->can('view', $project))
            abort(403);
         if ($project->archived_at)
            abort(400, __("You cannot modify activities for an archived project"));

         if ($user && $originalProjectId && (int) $originalProjectId !== (int) $model->project_id) {
            $originalProject = Project::find($originalProjectId);
            if ($originalProject && !$user->can('update', $originalProject))
               abort(403);
         }
      });

      static::deleting(function ($model) {
         if ($model->project_id && $model->int_project?->archived_at)
            abort(400, __("You cannot delete activities for an archived project"));
      });
   }
   

   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'messagecount',
      'intervaltypetext',
      'status',
   ];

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
      if($this->completed_at)
      return ['icon' => 'check', 'level' => 'info', 'text' => ''];
         
      if(!$this->responsible_user_id)
         return ['icon' => 'warning', 'level' => 'danger', 'text' => __("A responsible user has not been assigned")];
      
      if(!$this->due)
         return ['icon' => 'pending_actions', 'level' => 'info', 'text' => ''];

      if((strtotime($this->due) < time()) && (null != request()->user()) && ($this->responsible_user_id == request()->user()->id))
         return ['icon' => 'warning', 'level' => 'danger', 'text' => __("Activitiy is overdue")];
         
      if(strtotime($this->due) < time())
         return ['icon' => 'warning', 'level' => 'warning', 'text' => __("Activitiy is overdue")];
      
      return ['icon' => 'pending_actions', 'level' => 'info', 'text' => ''];
      
   }
   
   public function getMessagecountAttribute()
   {
      return $this->messages()->count();
   }
      
   public function getIntervaltypetextAttribute()
   {
      return __(strtolower($this->intervaltype));
   }

   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'name',
      'description',
      'due',
      'intervalnum',
      'intervaltype',
      'completed_at',
      'created_at',
      'updated_at',
      'responsible_user_id',
      'project_id',
      'estimated_cost',
      'messagecount',
      'intervaltypetext',
      'status',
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
      'project_id',
      'estimated_cost',
      'due',
      'completed_at',
      'intervalnum',
      'intervaltype'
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
      'completed',
   ];  
   
   /**
    * Index-function used for fetching multiple items via API
    */
   public static function index(User $user)
   {
      $returnCollection = (__CLASS__)::when((request()->has('search') && ("" != trim(request()->input('search')))), function (Builder $query) {
            $query->where('name', 'LIKE', '%'.request()->input('search').'%');
         })
         ->when(!$user->hasAnyPermission(['appsettings.edit']) || (1 == intval(request()->input('showmyonly', 0))), function (Builder $query) use ($user) {
            $query->where('responsible_user_id', $user->id);
         })
         ->when((0 == request()->input('showcompleted', 0)), function (Builder $query) {
            $query->whereNull('completed_at');
         })
         ->when(0 < intval(request()->input('responsible_user_id', 0)), function (Builder $query) {
            $query->where('responsible_user_id', intval(request()->input('responsible_user_id', 0)));
         })
         ->when(0 < intval(request()->input('id', 0)), function (Builder $query) {
            $query->where((new (__CLASS__))->getTable().'.id', intval(request()->input('id', 0)));
         })
         ->orderBy('due');
         
      if(request()->input('hidechecked', 0) && (new (__CLASS__))->status)  { return $returnCollection->get()->filter(function($item) { return ($item->status['level'] != 'info'); }); }
         
      return $returnCollection->paginate(request()->query('per_page'));
   }

   /**
    * Validation rules
    *
    * @var array<int, string>
    */
   public function getValidationRules()
   {
      return [
         'name' => ['required'],
         'description' => 'required|string',
         'responsible_user_id' => 'nullable|exists:users,id',
         'project_id' => 'nullable|exists:projects,id',
         'estimated_cost' => 'sometimes|nullable|numeric|min:0',
         'due' => 'required|date',
         'intervalnum' => 'sometimes|numeric|min:0|max:999',
      ];
   }
   
   public function int_responsible_user() : BelongsTo
   {
      return $this->belongsTo(User::class, 'responsible_user_id');
   }   

   public function int_project() : BelongsTo
   {
      return $this->belongsTo(Project::class, 'project_id');
   }

   /**
    * Completed
    */
   public function completed()
   {
      if(request()->user()->cannot('update', $this))
         abort(403);
      
      // Ensure correct responsible
      if((null == $this->responsible_user_id) ||
         ($this->responsible_user_id != auth()->user()->id))
      {
         abort(401, __("You are not the person responsible for this activity and can therefore not mark it as complete"));
      }
      
      // Ensure not already finished
      if(null != $this->completed_at)
         abort(400, 'The activity has already been completed');
     
      $this->completed_at = date("Y-m-d H:i:s");
      $this->update();
      
      // Create new instance if this is a recurring item
      if(null != $this->intervaltype)
      {
         $newactivity = $this->replicate(['completed_at']);
         $newactivity->due = date("Y-m-d", strtotime("+".$newactivity->intervalnum.' '.$newactivity->intervaltype));
         $newactivity->save();
      }
   }

}
