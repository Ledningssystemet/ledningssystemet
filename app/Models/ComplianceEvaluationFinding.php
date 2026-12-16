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
use Spatie\QueryBuilder\AllowedFilter;


class ComplianceEvaluationFinding extends Model
{
   protected $table = 'compliance_evaluation_findings';
      
   public static function getPrettyName($plural = false){ if($plural) { return __("Compliance evaluation requirement findings"); } else { return __("Compliance evaluation requirement finding"); }}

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

      static::saving(function ($model) {
         $validationData = $model->getAttributes();
         $validationData['compliance_evaluation_requirement_id'] = $model->compliance_evaluation_requirement_id;
         $validationData['compliance_evaluation_requirement_source_id'] = $model->compliance_evaluation_requirement_source_id;
         Validator::make($validationData, $model->getValidationRules())->validate();
         
         // Prevent updating of finished evaluations
         if ($model->exists && $model->isDirty(['findable_id', 'findable_type'])) {
            $originalType = $model->getOriginal('findable_type');
            if ($originalType === (new ComplianceEvaluationRequirement())->getMorphClass()) {
               $originalItem = ComplianceEvaluationRequirement::findOrFail($model->getOriginal('findable_id'));
            } elseif ($originalType === (new ComplianceEvaluationRequirementSource())->getMorphClass()) {
               $originalItem = ComplianceEvaluationRequirementSource::findOrFail($model->getOriginal('findable_id'));
            } else {
               abort(400, __('Invalid context'));
            }
            if ($originalItem->int_compliance_evaluation->finished)
               abort(400, __('A finished evaluation cannot be changed'));
         }

         $evaluation = $model->findable_type === (new ComplianceEvaluationRequirementSource())->getMorphClass()
            ? $model->int_compliance_evaluation_requirement_source?->int_compliance_evaluation
            : $model->int_compliance_evaluation_requirement?->int_compliance_evaluation;
         if (!$evaluation) {
            abort(422, __('A compliance evaluation checklist item is required'));
         }
         if($evaluation->finished)
            abort(400, __('A finished evaluation cannot be changed'));
         if ($model->compliance_evaluation_scope_id !== null
            && !ComplianceEvaluationScope::whereKey($model->compliance_evaluation_scope_id)
               ->where('compliance_evaluation_id', $evaluation->id)->exists()) {
            abort(422, __('The selected scope does not belong to this evaluation'));
         }
      });

      // Prevent updating of finished evaluations
      static::deleting(function ($model) {
         $evaluation = $model->findable_type === (new ComplianceEvaluationRequirementSource())->getMorphClass()
            ? $model->int_compliance_evaluation_requirement_source?->int_compliance_evaluation
            : $model->int_compliance_evaluation_requirement?->int_compliance_evaluation;
         if (!$evaluation) {
            abort(422, __('A compliance evaluation checklist item is required'));
         }
         if($evaluation->finished)
            abort(400, __('A finished evaluation cannot be changed'));
      });
      
   }

   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'compliance_evaluation_requirement_id',
      'compliance_evaluation_requirement_source_id',
   ];

   public function getComplianceEvaluationRequirementIdAttribute()
   {
      return $this->findable_type === (new ComplianceEvaluationRequirement())->getMorphClass()
         ? $this->findable_id
         : null;
   }

   public function setComplianceEvaluationRequirementIdAttribute($value): void
   {
      $this->attributes['findable_type'] = (new ComplianceEvaluationRequirement())->getMorphClass();
      $this->attributes['findable_id'] = $value;
      $this->unsetRelation('int_compliance_evaluation_requirement');
   }

   public function getComplianceEvaluationRequirementSourceIdAttribute()
   {
      return $this->findable_type === (new ComplianceEvaluationRequirementSource())->getMorphClass()
         ? $this->findable_id
         : null;
   }

   public function setComplianceEvaluationRequirementSourceIdAttribute($value): void
   {
      $this->attributes['findable_type'] = (new ComplianceEvaluationRequirementSource())->getMorphClass();
      $this->attributes['findable_id'] = $value;
      $this->unsetRelation('int_compliance_evaluation_requirement');
      $this->unsetRelation('int_compliance_evaluation_requirement_source');
   }

   public function scopeVisibleTo(Builder $query, User $user): Builder
   {
      return $query->whereIn('findable_type', [
         (new ComplianceEvaluationRequirement())->getMorphClass(),
         (new ComplianceEvaluationRequirementSource())->getMorphClass(),
      ]);
   }

   public static function getAllowedFilters(): array
   {
      return [
         AllowedFilter::exact('id'),
         AllowedFilter::callback('compliance_evaluation_requirement_id', fn (Builder $query, $value) =>
            $query->where('findable_type', (new ComplianceEvaluationRequirement())->getMorphClass())
               ->whereIn('findable_id', (array) $value)),
         AllowedFilter::callback('compliance_evaluation_requirement_source_id', fn (Builder $query, $value) =>
            $query->where('findable_type', (new ComplianceEvaluationRequirementSource())->getMorphClass())
               ->whereIn('findable_id', (array) $value)),
         AllowedFilter::exact('department_id'),
         AllowedFilter::exact('isnc'),
         AllowedFilter::partial('name'),
         AllowedFilter::partial('description'),
         AllowedFilter::partial('created_at'),
         AllowedFilter::partial('updated_at'),
      ];
   }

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
      'compliance_evaluation_requirement_id',
      'compliance_evaluation_requirement_source_id',
      'department_id',
      'compliance_evaluation_scope_id',
      'name',
      'description',
      'isnc',
      'created_at',
      'updated_at',
   ];

   
   /**
    * The attributes that are mass assignable.
    *
    * @var array<int, string>
    */
   protected $fillable = [
      'compliance_evaluation_requirement_id',
      'compliance_evaluation_requirement_source_id',
      'name',
      'description',
      'department_id',
      'compliance_evaluation_scope_id',
      'isnc',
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
      $sourceFinding = $this->findable_type === (new ComplianceEvaluationRequirementSource())->getMorphClass();
      $targetField = $sourceFinding
         ? 'compliance_evaluation_requirement_source_id'
         : 'compliance_evaluation_requirement_id';
      $targetClass = $sourceFinding
         ? ComplianceEvaluationRequirementSource::class
         : ComplianceEvaluationRequirement::class;

      return [
         'name' => 'required',
         $targetField => ['required', 'exists:'.$targetClass.',id'],
         'description' => 'required',
         'department_id' => 'required|exists:Ledningssystemet\Ledningssystemet\Models\Department,id',
         'compliance_evaluation_scope_id' => 'nullable|exists:compliance_evaluation_scopes,id',
         'isnc' => 'required|boolean',
      ];
   }
   
  /**
     * Get compliance evaluation requirement
     */
   public function int_compliance_evaluation_requirement() : MorphTo
   {
      return $this->morphTo('findable');
   }

    public function int_compliance_evaluation_requirement_source(): MorphTo
    {
       return $this->morphTo('findable');
    }

   public function int_department() : BelongsTo
   {
      return $this->belongsTo(Department::class, 'department_id');
   }   

   public function int_compliance_evaluation_scope(): BelongsTo
   {
      return $this->belongsTo(ComplianceEvaluationScope::class, 'compliance_evaluation_scope_id');
   }
}
