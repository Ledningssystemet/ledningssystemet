<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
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
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationFinding;
use Ledningssystemet\Ledningssystemet\Models\ActivityLog;
use Ledningssystemet\Ledningssystemet\Traits\HasNotifications;
use Ledningssystemet\Ledningssystemet\Models\Concerns\DefersRelationAttributeSync;
use Illuminate\Database\Eloquent\Casts\Attribute;



class ComplianceEvaluation extends Model
{
   use DefersRelationAttributeSync, HasNotifications;

   public static function getPrettyName($plural = false){ if($plural) { return __("Compliance evaluations"); } else { return __("Compliance evaluation"); }}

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
            
      if($personalOnly)
         return [];
      
      // Don't report if user cannot perform any changes anyway
      if((null != $user) && $user->cannot('create', ComplianceEvaluation::class))
         return [];
      
      $count = ComplianceEvaluation::whereNull('finished')->where('startdate', '<=', date("Y-m-d"))->count();
      if($count > 0)
         $retval[] = ['level' => 'warning', 'count' => $count, 'text' => __("Ongoing").' '.strtolower(ComplianceEvaluation::getPrettyName($count > 1)), 'url' => ((($user != null) && $user->can('viewAny',  get_called_class())) || (($user == null) && (null != auth()->user()) && (auth()->user()->can('viewAny', get_called_class())))) ? url()->query('/app/compliance-evaluations') : null];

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
         Validator::make($model->toArray(), $model->getValidationRules())->validate();
         
         // Prevent setting archived unless evaluation is finished
         if($model->isDirty('archived'))
         {
            if(null == $model->finished)
               abort(400, __('You cannot archive an unfinished evaluation'));
         }
         else
         {
            if($model->isDirty('finished'))
            {
               // Re-open if not archived, otherwise prevent changing of finished state
               if(null != $model->archived)
                  abort(400, __('An archived evaluation cannot be re-opened'));
            }
            else {
               // Prevent updating of finished evaluations
               if ($model->getOriginal('finished'))
                  abort(400, __('A finished evaluation cannot be changed'));
            }
         }

         // Prevent finishing until every requirement and source-level checklist item is evaluated.
         if ($model->finished && (
            $model->int_compliance_evaluation_requirements()->where('evaluated', false)->exists()
            || $model->int_compliance_evaluation_requirement_sources()
               ->where('include_requirements', false)
               ->where('evaluated', false)
               ->exists()
         )) {
            abort(400, __('An evaluation cannot be finished until all requirements have been evaluated'));
         }
      });
      
      static::saved(function ($model) {
         // Create findings if closing the evaluation
         if(!$model->getOriginal('finished') && $model->finished)
         {
            foreach($model->int_compliance_evaluation_requirements as $req)
            {
               foreach($req->int_compliance_evaluation_findings as $finding)
               {
                  $newFinding = new \Ledningssystemet\Ledningssystemet\Models\Finding();
                  $newFinding->name = $finding->name;
                  $newFinding->description = $finding->description;
                  $newFinding->department_id = $finding->department_id;
                  $newFinding->nonconformity = $finding->isnc;
                  $newFinding->compliance_evaluation_finding_id = $finding->id;
                  if ($finding->int_compliance_evaluation_scope) {
                     $newFinding->context_type = $finding->int_compliance_evaluation_scope->scopeable_type;
                     $newFinding->context_id = $finding->int_compliance_evaluation_scope->scopeable_id;
                  }
                  $newFinding->save();
                  
                  ActivityLog::addMessage(__("The finding was identified during compliance evaluation")." ".$model->name, $newFinding);
               }
            }         

            foreach($model->int_compliance_evaluation_requirement_sources as $source)
            {
               foreach($source->int_compliance_evaluation_findings as $finding)
               {
                  $newFinding = new \Ledningssystemet\Ledningssystemet\Models\Finding();
                  $newFinding->name = $finding->name;
                  $newFinding->description = $finding->description;
                  $newFinding->department_id = $finding->department_id;
                  $newFinding->nonconformity = $finding->isnc;
                  $newFinding->compliance_evaluation_finding_id = $finding->id;
                  if ($finding->int_compliance_evaluation_scope) {
                     $newFinding->context_type = $finding->int_compliance_evaluation_scope->scopeable_type;
                     $newFinding->context_id = $finding->int_compliance_evaluation_scope->scopeable_id;
                  }
                  $newFinding->save();

                  ActivityLog::addMessage(__("The finding was identified during compliance evaluation")." ".$model->name, $newFinding);
               }
            }
         } 
      });

      static::deleting(function ($model) {
         $requirementIds = $model->int_compliance_evaluation_requirements()->getQuery()->select('id');
         $sourceIds = $model->int_compliance_evaluation_requirement_sources()->getQuery()->select('id');
         ComplianceEvaluationFinding::query()
            ->where(function ($query) use ($requirementIds, $sourceIds) {
               $query->where(function ($requirementQuery) use ($requirementIds) {
                  $requirementQuery
                     ->where('findable_type', (new ComplianceEvaluationRequirement())->getMorphClass())
                     ->whereIn('findable_id', $requirementIds);
               })->orWhere(function ($sourceQuery) use ($sourceIds) {
                  $sourceQuery
                     ->where('findable_type', (new ComplianceEvaluationRequirementSource())->getMorphClass())
                     ->whereIn('findable_id', $sourceIds);
               });
            })
            ->delete();
      });
   }
   
   /**
    * Appended attributes
    */
   protected $appends = [
      'access',
      'requirement_sources',
      'scopes',
      'statistics',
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
      if($this->archived)
         return ['icon' => 'inventory_2', 'level' => 'info', 'text' => __('This evaluation is archived')];
      
      if($this->finished)
         return ['icon' => 'check', 'level' => 'info', 'text' => __('This evaluation is finished')];

      if(strtotime($this->startdate.' 00:00:00') <= time())
         return ['icon' => 'report', 'level' => 'warning', 'text' => __('This evaluation is ongoing')];

      return ['icon' => 'calendar_month', 'level' => 'info', 'text' => __('This evaluation is scheduled to start on').' '.date(__('Y-m-d'), strtotime($this->startdate))];
      
   }
   
   public function getRequirementsourcesAttribute()
   {
      if ($this->relationLoaded('int_requirement_sources')) {
         return $this->getRelation('int_requirement_sources')
            ->map(fn($obj) => [
               'id' => $obj->id,
               'name' => $obj->name,
               'reference' => $obj->reference,
               'not_applicable_at' => $obj->not_applicable_at,
               'evaluation_source_id' => $obj->pivot->id,
               'include_requirements' => (bool) $obj->pivot->include_requirements,
               'evaluated' => (bool) $obj->pivot->evaluated,
               'applicable' => (bool) $obj->pivot->applicable,
               'note' => $obj->pivot->note,
            ])
            ->all();
      }

      return Cache::rememberForever('ComplianceEvaluation.getRequirementsourcesAttribute.'.$this->id, function(){
         $retval = [];
         foreach($this->int_requirement_sources as $obj)
            $retval[] = [
               'id' => $obj->id,
               'name' => $obj->name,
               'reference' => $obj->reference,
               'not_applicable_at' => $obj->not_applicable_at,
               'evaluation_source_id' => $obj->pivot->id,
               'include_requirements' => (bool) $obj->pivot->include_requirements,
               'evaluated' => (bool) $obj->pivot->evaluated,
               'applicable' => (bool) $obj->pivot->applicable,
               'note' => $obj->pivot->note,
            ];
         return $retval;
      });
   }
   
   public function setRequirementsourcesAttribute($value)
   {
      $this->syncRelationAttribute('requirementsources', fn ($model) => $model->int_requirement_sources()->sync($value));
   }

   public function getScopesAttribute()
   {
      if (!$this->exists) {
         return collect();
      }

      $scopes = $this->relationLoaded('int_compliance_evaluation_scope')
         ? $this->getRelation('int_compliance_evaluation_scope')
         : $this->int_compliance_evaluation_scope()->get();

      if ($user = auth()->user()) {
         Gate::forUser($user)->authorize('viewAny', ComplianceEvaluationScope::class);
         foreach ($scopes as $scope) {
            Gate::forUser($user)->authorize('view', $scope);
         }
      }

      return $scopes;
   }

   public function setScopesAttribute($value): void
   {
      Validator::make(['scopes' => $value], [
         'scopes' => ['array'],
         'scopes.*.scopeable_type' => ['required', Rule::in([
            Site::class, Asset::class, Process::class, Department::class,
            InformationType::class, Supplier::class, ProcessActivity::class, Customer::class,
         ])],
         'scopes.*.scopeable_id' => ['required', 'integer', 'min:1'],
      ])->validate();

      $this->syncRelationAttribute('scopes', function ($model) use ($value) {
         $desired = collect($value)->keyBy(fn ($scope) => $scope['scopeable_type'].':'.$scope['scopeable_id']);
         $existing = $model->int_compliance_evaluation_scope()->get();
         foreach ($existing as $scope) {
            $key = $scope->scopeable_type.':'.$scope->scopeable_id;
            if (!$desired->has($key)) {
               $scope->delete();
            } else {
               $desired->forget($key);
            }
         }
         foreach ($desired as $scope) {
            $model->int_compliance_evaluation_scope()->create($scope);
         }
         $model->unsetRelation('int_compliance_evaluation_scope');
      });
   }
   
   public function getComplianceEvaluationRequirementsAttribute()
   {
      if ($this->relationLoaded('int_compliance_evaluation_requirements')) {
         return $this->getRelation('int_compliance_evaluation_requirements');
      }

      return Cache::rememberForever('ComplianceEvaluation.getComplianceEvaluationRequirementsAttribute.'.$this->id, function(){
         return $this->int_compliance_evaluation_requirements()->get();
      });
   }
   
   public function getStatisticsAttribute()
   {
       $precomputedKeys = [
          'stats_requirements_count',
          'stats_pass_count',
          'stats_fail_count',
          'stats_na_count',
          'stats_open_count',
          'stats_source_requirements_count',
          'stats_source_pass_count',
          'stats_source_fail_count',
          'stats_source_na_count',
          'stats_source_open_count',
       ];

       if (count(array_intersect($precomputedKeys, array_keys($this->attributes))) === count($precomputedKeys)) {
          return [
             'requirements' => intval($this->attributes['stats_requirements_count']) + intval($this->attributes['stats_source_requirements_count']),
             'pass' => intval($this->attributes['stats_pass_count']) + intval($this->attributes['stats_source_pass_count']),
             'fail' => intval($this->attributes['stats_fail_count']) + intval($this->attributes['stats_source_fail_count']),
             'na' => intval($this->attributes['stats_na_count']) + intval($this->attributes['stats_source_na_count']),
             'open' => intval($this->attributes['stats_open_count']) + intval($this->attributes['stats_source_open_count']),
          ];
       }

       return $this->getstats();
   }
   
    /**
     * Mutator for finished
     */
    protected function finished(): Attribute
    {
        return Attribute::make(
            set: fn ($value) => (0 < intval($value) ? date("Y-m-d H:i:s") : null),
        );
    }   
   
    /**
     * Mutator for archived
     */
    protected function archived(): Attribute
    {
        return Attribute::make(
            set: fn ($value) => ($value ? date("Y-m-d H:i:s") : null),
        );
    }   

   /**
    * The attributes that shall be visible during serialization.
    */
   protected $visible = [
      'access',
      'id',
      'name',
      'startdate',
      'description',
      'participants',
      'summary',
      'finished',
      'archived',
      'created_at',
      'updated_at',
      'requirement_sources',
      'scopes',
      'statistics',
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
      'participants',
      'startdate',
      'requirement_sources',
      'summary',
      'scopes',
      'finished',
      'archived',
    ];



   /**
    * The public actions available
    */
   public $actions = [
      'finish',
      'archive',
      'generate',
      'report',
   ];

   /**
    * The attributes that should be cast.
    *
    * @var array<string, string>
    */
   protected $casts = [
   ];
    
   public function scopeVisibleTo(Builder $query, User $user): Builder
   {
     return $query->with([
            'int_requirement_sources:id,name,reference,not_applicable_at',
            'int_compliance_evaluation_scope',
         ])
         ->withCount([
            'int_compliance_evaluation_requirements as stats_requirements_count',
            'int_compliance_evaluation_requirements as stats_open_count' => function ($query) {
               $query->where('evaluated', false);
            },
            'int_compliance_evaluation_requirements as stats_na_count' => function ($query) {
               $query->where('evaluated', true)->where('applicable', false);
            },
            'int_compliance_evaluation_requirements as stats_fail_count' => function ($query) {
               $query
                  ->where('evaluated', true)
                  ->where('applicable', true)
                  ->whereHas('int_compliance_evaluation_findings', function ($findingQuery) {
                     $findingQuery->where('isnc', true);
                  });
            },
            'int_compliance_evaluation_requirements as stats_pass_count' => function ($query) {
               $query
                  ->where('evaluated', true)
                  ->where('applicable', true)
                  ->whereDoesntHave('int_compliance_evaluation_findings', function ($findingQuery) {
                     $findingQuery->where('isnc', true);
                  });
            },
            'int_compliance_evaluation_requirement_sources as stats_source_requirements_count' => function ($query) {
               $query->where('include_requirements', false);
            },
            'int_compliance_evaluation_requirement_sources as stats_source_open_count' => function ($query) {
               $query->where('include_requirements', false)->where('evaluated', false);
            },
            'int_compliance_evaluation_requirement_sources as stats_source_na_count' => function ($query) {
               $query->where('include_requirements', false)->where('evaluated', true)->where('applicable', false);
            },
            'int_compliance_evaluation_requirement_sources as stats_source_fail_count' => function ($query) {
               $query->where('include_requirements', false)
                  ->where('evaluated', true)
                  ->where('applicable', true)
                  ->whereHas('int_compliance_evaluation_findings', function ($findingQuery) {
                     $findingQuery->where('isnc', true);
                  });
            },
            'int_compliance_evaluation_requirement_sources as stats_source_pass_count' => function ($query) {
               $query->where('include_requirements', false)
                  ->where('evaluated', true)
                  ->where('applicable', true)
                  ->whereDoesntHave('int_compliance_evaluation_findings', function ($findingQuery) {
                     $findingQuery->where('isnc', true);
                  });
            },
         ]);
   }
    
    
   /**
    * Validation rules
    *
    * @var array<int, string>
    */
   public function getValidationRules()
   {
      return [
         'name' => ['required', 'max:100'],
         'startdate' => 'required|date',
      ];
   }
   
   /**
     * Get requirement sources
     */
   public function int_requirement_sources() : BelongsToMany
   {
      return $this->belongsToMany(RequirementSource::class)
         ->withPivot(['id', 'note', 'include_requirements', 'evaluated', 'applicable']);
   }

   /**
     * Get compliance evaluation requirements
     */
   public function int_compliance_evaluation_requirements() : HasMany
   {
      return $this->hasMany(ComplianceEvaluationRequirement::class);
   }

   /**
    * Get compliance evaluation requirement sources
    */
   public function int_compliance_evaluation_requirement_sources() : HasMany
   {
      return $this->hasMany(ComplianceEvaluationRequirementSource::class);
   }

   public function int_compliance_evaluation_scope() : HasMany
   {
      return $this->hasMany(ComplianceEvaluationScope::class);
   }

   public function report(): array
   {
      abort_unless(request()->user()->can('view', $this), 403);

      $escape = static function ($value): string {
         $text = str_replace(["\r\n", "\r"], "\n", (string) ($value ?? ''));
         $text = preg_replace('/([\\\\`*_{}\[\]()#+.!|>~-])/', '\\\\$1', $text);
         return str_replace("\n", "  \n", $text);
      };

      $lines = [
         '# '.$escape($this->name),
         '',
         '**'.__('Start date').':** '.$escape($this->startdate),
         '',
         '## '.__('Participants'),
         '',
         $escape($this->participants),
         '',
         '## '.__('Description'),
         '',
         $escape($this->description),
         '',
         '## '.__('Scope'),
         '',
      ];
      foreach ($this->int_compliance_evaluation_scope()->with('scopeable')->get() as $scope) {
         $lines[] = '- '.$escape($scope->scopeable?->name);
      }
      $lines = array_merge($lines, ['', '## '.__('Summary'), '', $escape($this->summary), '', '## '.__('Checklist'), '']);
      $sources = $this->int_compliance_evaluation_requirement_sources()
         ->with(['int_requirement_source', 'int_compliance_evaluation_findings.int_compliance_evaluation_scope.scopeable'])->get();
      $requirements = $this->int_compliance_evaluation_requirements()
         ->with('int_compliance_evaluation_findings.int_compliance_evaluation_scope.scopeable')->get()->groupBy('cers_id');

      foreach ($sources as $source) {
         $lines[] = '### '.$escape($source->int_requirement_source?->name);
         $lines[] = '';
         if ($source->include_requirements && $source->note) {
            $lines[] = $escape($source->note);
            $lines[] = '';
         }
         $items = $source->include_requirements ? ($requirements[$source->id] ?? collect()) : collect([$source]);
         foreach ($items as $item) {
            $findings = $item->int_compliance_evaluation_findings;
            $status = $findings->contains('isnc', true) ? __('Non-conformity')
               : ($findings->isNotEmpty() ? __('Observation')
                  : (!$item->applicable ? __('Not applicable') : ($item->evaluated ? __('Approved') : __('Not evaluated'))));
            $lines[] = '#### '.$escape($item->name ?? $source->int_requirement_source?->name);
            $lines[] = '';
            $lines[] = '**'.__('Status').':** '.$escape($status);
            $lines[] = '';
            if ($item->description ?? null) {
               $lines[] = $escape($item->description);
               $lines[] = '';
            }
            $lines[] = $escape($item->note);
            $lines[] = '';
            foreach ($findings as $finding) {
               $lines[] = '- **'.$escape($finding->isnc ? __('Non-conformity') : __('Observation')).':** '.$escape($finding->name);
               if ($finding->int_compliance_evaluation_scope?->scopeable) {
                  $lines[] = '  **'.__('Scope').':** '.$escape($finding->int_compliance_evaluation_scope->scopeable->name);
               }
               $lines[] = '  '.$escape($finding->description);
               $lines[] = '';
            }
         }
      }

      $markdown = implode("\n", $lines);
      return [
         'markdown' => $markdown,
         'html' => Str::markdown($markdown, ['html_input' => 'strip', 'allow_unsafe_links' => false]),
      ];
   }

   /**
    * Get statistics
    */
   public function getstats()
   {
      $retval = array(
         'requirements' => 0,
         'pass' => 0,
         'fail' => 0,
         'na' => 0,
         'open' => 0,
      );

      $requirements = $this->relationLoaded('int_compliance_evaluation_requirements')
         ? $this->getRelation('int_compliance_evaluation_requirements')
         : $this->int_compliance_evaluation_requirements()->select(['id', 'evaluated', 'applicable'])->get();

      $requirementIds = $requirements->pluck('id')->all();
      $failedRequirementIds = [];

      if (!empty($requirementIds)) {
         $failedRequirementIds = ComplianceEvaluationFinding::query()
            ->where('findable_type', (new ComplianceEvaluationRequirement())->getMorphClass())
            ->whereIn('findable_id', $requirementIds)
            ->where('isnc', '1')
            ->groupBy('findable_id')
            ->pluck('findable_id')
            ->flip()
            ->all();
      }

      foreach($requirements as $req)
      {
         $retval['requirements']++;
         
         if($req->evaluated)
         {
            if($req->applicable)
            {
               if(array_key_exists($req->id, $failedRequirementIds))
                  $retval['fail']++;
               else
                  $retval['pass']++;
            }
            else
            {
               $retval['na']++;
            }
         }
         else
            $retval['open']++;
      }

      $sourcePoints = $this->int_compliance_evaluation_requirement_sources()
         ->where('include_requirements', false)
         ->withCount([
            'int_compliance_evaluation_findings as nc_count' => fn ($query) => $query->where('isnc', true),
         ])
         ->get();

      foreach ($sourcePoints as $source)
      {
         $retval['requirements']++;
         if ($source->evaluated) {
            if (!$source->applicable) {
               $retval['na']++;
            } elseif ($source->nc_count > 0) {
               $retval['fail']++;
            } else {
               $retval['pass']++;
            }
         } else {
            $retval['open']++;
         }
      }
      
      return $retval;
   }
   
   /**
    * Generate checklist
    */
   public function generate()
   {
      if(!request()->user()->can('update', $this))
         abort(403);
      
      // Ignore if already in this state
      if(null != $this->finished)
         throw new \Ledningssystemet\Ledningssystemet\Exceptions\SoftException(__('Cannot alter a finished checklist'));

      $startedRequirements = $this->int_compliance_evaluation_requirements()
         ->where(function ($query) {
            $query->where('evaluated', true)->orWhere('applicable', false)
               ->orWhere(function ($notes) { $notes->whereNotNull('note')->where('note', '!=', ''); })
               ->orWhereHas('int_compliance_evaluation_findings');
         })->exists();
      $startedSources = $this->int_compliance_evaluation_requirement_sources()
         ->where(function ($query) {
            $query->where('evaluated', true)->orWhere('applicable', false)
               ->orWhere(function ($notes) { $notes->whereNotNull('note')->where('note', '!=', ''); })
               ->orWhereHas('int_compliance_evaluation_findings');
         })->exists();
      if ($startedRequirements || $startedSources || trim((string) $this->summary) !== '') {
         abort(400, __('Cannot regenerate a started checklist'));
      }
      
      // Sync requirement sources
      $requirementSourceIds = array_values(array_unique(array_map(
         'intval',
         (array) request()->input('reqsources', [])
      )));
      $includeRequirements = request()->boolean('include_requirements', true);
      $sourcePivot = array_fill_keys(
         $requirementSourceIds,
         ['include_requirements' => $includeRequirements]
      );

      DB::transaction(function () use ($requirementSourceIds, $includeRequirements, $sourcePivot) {
      $existingSourceLinks = $this->int_compliance_evaluation_requirement_sources()->get();
      $removedSourceLinks = $existingSourceLinks->whereNotIn('requirement_source_id', $requirementSourceIds);
      foreach ($removedSourceLinks as $sourceLink) {
         $this->int_compliance_evaluation_requirements()
            ->where('cers_id', $sourceLink->id)
            ->get()
            ->each
            ->delete();
         $sourceLink->int_compliance_evaluation_findings()->delete();
      }

      if (!$includeRequirements) {
         $this->int_compliance_evaluation_requirements()->get()->each->delete();
      } else {
         $this->int_compliance_evaluation_requirement_sources()
            ->whereIn('requirement_source_id', $requirementSourceIds)
            ->get()
            ->each(fn ($sourceLink) => $sourceLink->int_compliance_evaluation_findings()->delete());
      }

      $this->int_requirement_sources()->sync($sourcePivot);
      Cache::forget('ComplianceEvaluation.getRequirementsourcesAttribute.'.$this->id);
      
      // Generate requirements
      $requirements = [];
      foreach($this->int_requirement_sources()->withPivot('id')->get() as $rs)
      {
         if (!$rs->pivot->include_requirements) {
            continue;
         }

         foreach($rs->int_requirements as $sourcereq)
            $requirements[$sourcereq->id] = [
               'compliance_evaluation_id' => $this->id,
               'requirement_id' => $sourcereq->id,
               'cers_id' => $rs->pivot->id,
               'name' => $sourcereq->name,
               'reference' => $sourcereq->reference,
               'description' => $sourcereq->description,
               'governance' => $sourcereq->governance,
               'created_at' => date("Y-m-d H:i:s"),
               'updated_at' => date("Y-m-d H:i:s"),
            ];
      }

      $staleRequirements = $this->int_compliance_evaluation_requirements();
      if ($requirements) {
         $staleRequirements->whereNotIn('requirement_id', array_keys($requirements));
      }
      $staleRequirements->get()->each->delete();
      
      // Create any missing requirements
      foreach(array_keys($requirements) as $key)
      {
         // Check if already in list
         $existingreq = $this->int_compliance_evaluation_requirements()->where('requirement_id', $key)->first();
         
         // Create if new
         if(null == $existingreq)
         {
            $cer = new ComplianceEvaluationRequirement;
            foreach(array_keys($requirements[$key]) as $objkey)
               $cer->$objkey = $requirements[$key][$objkey];

            $cer->applicable = true;
            $cer->save();
         }
         else // Update
         {
            $existingreq->name = $requirements[$key]['name'];
            $existingreq->reference = $requirements[$key]['reference'];
            $existingreq->description = $requirements[$key]['description'];
            $existingreq->governance = $requirements[$key]['governance'];
            $existingreq->save();
         }
      }
      });
   }


}
