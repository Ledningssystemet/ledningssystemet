<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Illuminate\Support\Facades\Cache;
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
use Spatie\QueryBuilder\AllowedFilter;

class ComplianceEvaluationRequirement extends Model
{
      
   public static function getPrettyName($plural = false){ if($plural) { return __("Compliance evaluation requirements"); } else { return __("Compliance evaluation requirement"); }}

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
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'compliance_evaluation_requirement';

   /**
    * Bootstrap any application services.
    *
    * @return void
    */
   public static function boot()
   {
      parent::boot();

      static::saving(function ($model) {
         Validator::make($model->getAttributes(), $model->getValidationRules())->validate();
      });

      // Prevent updating of finished evaluations
      static::updating(function ($model) {
         if($model->int_compliance_evaluation->finished)
            abort(400, __('A finished evaluation cannot be changed'));
      });

      static::deleting(function ($model) {
         $model->int_compliance_evaluation_findings()->delete();
      });
   }

   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'controls',
      'nccount',
      'obscount',
      'status',
      'requirement_applicable',
      'requirement_source_id',
      'requirement_ordinal',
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
      if($this->getNccountAttribute() > 0 || $this->getObscountAttribute() > 0)
         return ['icon' => 'report', 'level' => 'info', 'text' => ''];
      
      if(!$this->evaluated)
         return ['icon' => 'warning', 'level' => 'warning', 'text' => ''];
      
      if(!$this->applicable)
         return ['icon' => 'close', 'level' => 'warning', 'text' => ''];
      
      return ['icon' => 'check', 'level' => 'info', 'text' => ''];
      
   }
   
   public function getControlsAttribute()
   {
      return Cache::rememberForever('ComplianceEvaluationRequirement.getControlsAttribute.'.$this->id, function(){
         if($this->int_requirement)
            return $this->int_requirement->int_controls()->get();
         else
            return [];
      });
   }

   public function getNccountAttribute()
   {
        if (array_key_exists('nccount', $this->attributes)) {
            return intval($this->attributes['nccount']);
        }

        if ($this->relationLoaded('int_compliance_evaluation_findings')) {
            return $this->getRelation('int_compliance_evaluation_findings')
               ->where('isnc', true)
               ->count();
        }

       return $this->int_compliance_evaluation_findings()->where('isnc', true)->count();
   }
   
   public function getObscountAttribute()
   {
        if (array_key_exists('obscount', $this->attributes)) {
            return intval($this->attributes['obscount']);
        }

        if ($this->relationLoaded('int_compliance_evaluation_findings')) {
            return $this->getRelation('int_compliance_evaluation_findings')
               ->where('isnc', false)
               ->count();
        }

       return $this->int_compliance_evaluation_findings()->where('isnc', false)->count();
   }
   
   public function getRequirementApplicableAttribute()
   {
      if ($this->relationLoaded('int_requirement')) {
         return $this->getRelation('int_requirement')?->applicable;
      }

      return $this->int_requirement?->applicable;
   }

   public function getRequirementSourceIdAttribute()
   {
      return $this->int_requirement?->requirement_source_id;
   }

   public function getRequirementOrdinalAttribute()
   {
      return $this->int_requirement?->ordinal;
   }

   public function scopeVisibleTo(Builder $query, User $user): Builder
   {
      return $query->with('int_requirement:id,applicable,requirement_source_id,ordinal')
         ->withCount([
            'int_compliance_evaluation_findings as nccount' => fn ($q) => $q->where('isnc', true),
            'int_compliance_evaluation_findings as obscount' => fn ($q) => $q->where('isnc', false),
         ]);
   }

   public static function getAllowedFilters(): array
   {
      return [
         AllowedFilter::exact('id'),
         AllowedFilter::exact('compliance_evaluation_id'),
         AllowedFilter::exact('requirement_id'),
         AllowedFilter::exact('cers_id'),
         AllowedFilter::exact('evaluated'),
         AllowedFilter::exact('applicable'),
         AllowedFilter::partial('name'),
         AllowedFilter::partial('reference'),
         AllowedFilter::partial('description'),
         AllowedFilter::partial('governance'),
         AllowedFilter::partial('note'),
         AllowedFilter::partial('created_at'),
         AllowedFilter::partial('updated_at'),
         AllowedFilter::callback('requirement_source_id', fn (Builder $query, $value) =>
            $query->whereHas('int_requirement', fn (Builder $requirement) => $requirement->where('requirement_source_id', $value))),
      ];
   }
   
   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'compliance_evaluation_id',
      'requirement_id',
      'cers_id',
      'name',
      'reference',
      'description',
      'governance',
      'note',
      'evaluated',
      'applicable',
      'created_at',
      'updated_at',
      'controls',
      'nccount',
      'obscount',
      'status',
      'requirement_applicable',
      'requirement_source_id',
      'requirement_ordinal',
   ];

   
   /**
    * The attributes that are mass assignable.
    *
    * @var array<int, string>
    */
   protected $fillable = [
      'evaluated',
      'applicable',
      'note',
   ];


   /**
    * The attributes that should be cast.
    *
    * @var array<string, string>
    */
   protected $casts = [
   ];

   /**
    * Validation rules
    *
    * @var array<int, string>
    */
   public function getValidationRules()
   {
      return [
         'compliance_evaluation_id' => 'required|exists:compliance_evaluations,id',
         'requirement_id' => 'required|exists:requirements,id',
         'cers_id' => 'required|exists:compliance_evaluation_requirement_source,id',
         'name' => 'required|string',
         'reference' => 'required|string',
      ];
   }
   
   /**
     * Get compliance evaluations
     */
   public function int_compliance_evaluation_findings() : MorphMany
   {
      return $this->morphMany(ComplianceEvaluationFinding::class, 'findable');
   }
   
   /**
     * Get compliance evaluation
     */
   public function int_compliance_evaluation() : BelongsTo
   {
      return $this->belongsTo(ComplianceEvaluation::class, 'compliance_evaluation_id');
   }

   /**
     * Get requirement
     */
   public function int_requirement() : BelongsTo
   {
      return $this->belongsTo(Requirement::class, 'requirement_id');
   }
}
