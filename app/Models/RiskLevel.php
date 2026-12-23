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
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Cache;

use Illuminate\Support\Facades\DB;

class RiskLevel extends Model
{
      
   public function listModifier(Builder $query): Builder
   {
      return $query->select('id', 'name')->orderBy('ordinal')->orderBy('id');
   }

   public static function getPrettyName($plural = false){ if($plural) { return __("Risk levels"); } else { return __("Risk level"); }}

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
   }
   
   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'risk_mappings',
   ];

   public function getAccessAttribute($user = null)
   {
      if(null == $user)
         $user = auth()->user();

      if(null == $user)
         return null;

      return ['create' => $user->can('create', $this), 'read' => $user->can('view', $this), 'update' => $user->can('update', $this), 'delete' => $user->can('delete', $this)];
   }


   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'name',
      'description',
      'ordinal',
      'color',
      'risk_mappings',
      'created_at',
      'updated_at',
      'reassessment_days_withoutplans',
      'reassessment_days_withplans',
   ];

      
   /**
    * The attributes that are mass assignable.
    *
    * @var array<int, string>
    */
   protected $fillable = [
      'name',
      'description',
      'ordinal',
   ];


   /**
    * The attributes that should be cast.
    *
    * @var array<string, string>
    */
   protected $casts = [
   ];
    
  /**
    * Index-function used for fetching multiple items via API
    */
   public static function index(User $user)
   {
      $returnCollection = (__CLASS__)::when((request()->has('search') && ("" != trim(request()->input('search')))), function (Builder $query) {
            $query->where('name', 'LIKE', '%'.request()->input('search').'%')
                  ->orWhere('description', 'LIKE', '%'.request()->input('search').'%');
         })
         ->when(0 < intval(request()->input('id', 0)), function (Builder $query) {
            $query->where((new (__CLASS__))->getTable().'.id', intval(request()->input('id', 0)));
         })
         ->orderBy('ordinal', 'desc');
         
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
         'name' => ['required', Rule::unique('risk_levels')->ignore($this->id)],
         'description' => 'required|string',
         'color' => 'required|string|regex:/\A[0-9a-fA-F]{6}\z/',
         'ordinal' => 'required|numeric',
      ];
   }   

   /**
    * Get risk level by probability and consequence combination
    */
   public static function getRisklevel($probability, $consequence)
   {
      if((null == $probability) ||
         (null == $consequence))
         return null;

      return Cache::rememberForever('risklevel_'.$probability->id.'_'.$consequence->id, function() use ($probability, $consequence) {
         $mappings = DB::table('risk_level_mappings')
            ->where('probability_level_id', $probability->id)
            ->where('consequence_level_id', $consequence->id)
            ->select(['risk_level_id'])
            ->get();

         if(0 == count($mappings))
            return null;

         return RiskLevel::findOrFail($mappings[0]->risk_level_id);
      });
   }

   public function getRiskMappingsAttribute(): array
   {
      return DB::table('risk_level_mappings')
         ->where('risk_level_id', $this->id)
         ->get(['probability_level_id', 'consequence_level_id'])
         ->map(fn ($mapping) => [
            'probability_level_id' => $mapping->probability_level_id,
            'consequence_level_id' => $mapping->consequence_level_id,
         ])
         ->all();
   }
}
