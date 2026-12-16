<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProjectActivity extends Model
{
    protected ?array $riskIdsToSync = null;

    private bool $initializingFromTemplate = false;

    protected $appends = ['access', 'risks'];

    protected $visible = [
        'id', 'name', 'description', 'project_id', 'responsible_user_id',
        'startdate', 'due', 'estimated_cost', 'estimated_hours', 'completed_at',
        'created_at', 'updated_at', 'access', 'risks', 'recurring_project_activity_id',
    ];

    protected $fillable = [
        'name', 'description', 'project_id', 'responsible_user_id',
        'startdate', 'due', 'estimated_cost', 'estimated_hours', 'completed_at', 'risks', 'recurring_project_activity_id',
    ];

    public static function getPrettyName($plural = false)
    {
        return $plural ? __('Project activities') : __('Project activity');
    }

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

        // If a department is specified, return an empty array as activities are not department-specific
        if (null !== $department) {
            return $retval;
        }

        // If no user is selected, then we cannot derive activities where the user is responsible
        if (null === $user) {
            return $retval;
        }

        $query = self::query()->where('responsible_user_id', $user->id);

        // Calculate the number of activities that have the (optional) due date being passed but the activity is not yet completed
        $count = $query->whereNotNull('due')
                       ->where('due', '<', date("Y-m-d"))
                       ->whereNull('completed_at')
                       ->count();
        if ($count) {
            $retval[] = ['level' => 'danger', 'count' => $count, 'text' => self::getPrettyName($count > 1).' '.__("overdue"), 'url' => url()->query('/app/projects')];
        }

        return $retval;
    }

    public static function createFromProjectTemplate(Project $project, ProjectTypeActivity $template): self
    {
        if (! $project->wasRecentlyCreated || $project->project_type_id != $template->project_type_id) {
            abort(403);
        }

        $activity = new self;
        $activity->name = $template->name;
        $activity->description = $template->description;
        $activity->startdate = date('Y-m-d', strtotime($project->start_date.' +'.$template->start_offset_days.' days'));
        $activity->due = $template->due_offset_days !== null
            ? date('Y-m-d', strtotime($activity->startdate.' +'.$template->due_offset_days.' days'))
            : null;
        $activity->project_id = $project->id;
        $activity->responsible_user_id = $project->responsible_user_id;
        $activity->initializingFromTemplate = true;
        $activity->save();
        $activity->initializingFromTemplate = false;

        return $activity;
    }

    public function save(array $options = [])
    {
        return DB::transaction(function () use ($options) {
            Project::whereKey($this->getOriginal('project_id') ?? $this->project_id)->lockForUpdate()->first();

            return parent::save($options);
        });
    }

    public function delete()
    {
        return DB::transaction(function () {
            Project::whereKey($this->project_id)->lockForUpdate()->first();

            return parent::delete();
        });
    }

    protected static function boot(): void
    {
        parent::boot();

        static::saving(function (self $activity): void {
            Validator::make($activity->getAttributes(), $activity->getValidationRules())->validate();

            $project = Project::findOrFail($activity->project_id);
            if (! $activity->initializingFromTemplate && auth()->user() && ! $project->canWrite(auth()->user())) {
                abort(403);
            }
            if ($project->archived_at) {
                abort(400, __('You cannot modify activities for an archived project'));
            }
            if ($activity->exists && $activity->isDirty('project_id')) {
                abort(422, __('The project of an activity cannot be changed'));
            }
            if ($activity->exists && $activity->isDirty('recurring_project_activity_id')) {
                throw ValidationException::withMessages([
                    'recurring_project_activity_id' => __('The recurrence of an activity cannot be changed'),
                ]);
            }
            if ($activity->recurring_project_activity_id && ! $activity->completed_at
                && self::where('recurring_project_activity_id', $activity->recurring_project_activity_id)
                    ->whereNull('completed_at')->when($activity->exists, fn (Builder $query) => $query->whereKeyNot($activity->id))->exists()) {
                throw ValidationException::withMessages([
                    'completed_at' => __('An unfinished activity already exists for this recurrence'),
                ]);
            }
            if ($activity->exists && ! $activity->completed_at && $activity->int_work_packages()->whereNotNull('completed_at')->exists()) {
                throw ValidationException::withMessages([
                    'completed_at' => __('Reopen all completed work packages containing this activity before reopening it'),
                ]);
            }
            if ($activity->riskIdsToSync !== null) {
                Validator::make(['risks' => $activity->riskIdsToSync], [
                    'risks.*' => [Rule::exists('project_risks', 'id')->where('project_id', $activity->project_id)],
                ])->validate();

                $existingRiskIds = $activity->exists
                    ? $activity->int_risks()->pluck('project_risks.id')->map(fn ($id): int => (int) $id)->all()
                    : [];
                $newRiskIds = array_values(array_diff($activity->riskIdsToSync, $existingRiskIds));
                $removedRiskIds = array_values(array_diff($existingRiskIds, $activity->riskIdsToSync));
                Validator::make(['risks' => $newRiskIds], [
                    'risks.*' => [
                        Rule::exists('project_risks', 'id')->whereNull('assessed_at'),
                    ],
                ], [
                    'risks.*' => __('You cannot add activities to an approved project risk'),
                ])->validate();

                if ($removedRiskIds && $activity->int_risks()
                    ->whereIn('project_risks.id', $removedRiskIds)
                    ->whereNotNull('assessed_at')
                    ->exists()) {
                    throw ValidationException::withMessages([
                        'risks' => __('Reopen the approved project risk for reassessment before unlinking or deleting its activity'),
                    ]);
                }
            }
        });

        static::saved(function (self $activity): void {
            if ($activity->riskIdsToSync !== null) {
                $activity->int_risks()->sync($activity->riskIdsToSync);
                $activity->riskIdsToSync = null;
                $activity->unsetRelation('int_risks');
            }
        });

        static::updated(function (self $activity): void {
            if (! $activity->wasChanged('completed_at')
                || $activity->getOriginal('completed_at') !== null
                || $activity->completed_at === null
                || ! $activity->recurring_project_activity_id) {
                return;
            }

            $recurring = $activity->int_recurring_project_activity;
            if (! $recurring || $recurring->int_activities()->whereNull('completed_at')->exists()) {
                return;
            }

            $nextDate = $recurring->nextOccurrenceAfter(CarbonImmutable::parse($activity->completed_at));
            $recurring->createInstanceOn($nextDate);
        });

        static::deleting(function (self $activity): void {
            if ($activity->int_risks()->whereNotNull('assessed_at')->exists()) {
                throw ValidationException::withMessages([
                    'risks' => __('Reopen the approved project risk for reassessment before unlinking or deleting its activity'),
                ]);
            }
            if ($activity->int_project?->archived_at) {
                abort(400, __('You cannot delete activities for an archived project'));
            }
            if ($activity->int_work_packages()->whereNotNull('completed_at')->exists()) {
                abort(422, __('Reopen all completed work packages containing this activity before deleting it'));
            }
        });
    }

    public function getAccessAttribute($user = null): ?array
    {
        $user ??= auth()->user();
        if (! $user) {
            return null;
        }

        return [
            'create' => $user->can('create', self::class),
            'read' => $user->can('view', $this),
            'update' => $user->can('update', $this),
            'delete' => $user->can('delete', $this),
        ];
    }

    public function getRisksAttribute(): array
    {
        return $this->int_risks->map(fn (ProjectRisk $risk): array => [
            'id' => $risk->id, 'name' => $risk->name,
        ])->all();
    }

    public function setRisksAttribute($value): void
    {
        Validator::make(['risks' => $value], [
            'risks' => 'array',
            'risks.*' => ['integer', 'distinct'],
        ])->validate();
        $this->riskIdsToSync = $value;
    }

    public function getValidationRules(): array
    {
        return [
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'project_id' => 'required|exists:projects,id',
            'responsible_user_id' => 'nullable|exists:users,id',
            'startdate' => 'nullable|date',
            'due' => $this->startdate ? 'nullable|date|after_or_equal:startdate' : 'nullable|date',
            'estimated_cost' => 'nullable|numeric|min:0|max:99999999.99',
            'estimated_hours' => 'nullable|integer|min:0|max:4294967295',
            'completed_at' => 'nullable|date',
            'recurring_project_activity_id' => ['nullable', 'integer', Rule::exists('recurring_project_activities', 'id')->where('project_id', $this->project_id)],
        ];
    }

   public function scopeVisibleTo(Builder $query, User $user): Builder
   {
      if ($user->hasAnyPermission(['superadmin.edit'])) {
         return $query;
      }

      // Check if there is a filter for project_id in the request and if the user has access to that project
      if( request()->has('filter[project_id]')) {
         $query->where('project_id', request()->input('filter[project_id]'))
         ->whereHas('int_project', function (Builder $query) use ($user) {;
               $query->whereHas('int_users', function (Builder $query) use ($user) {
                  $query->where('users.id', $user->id);
               })
               ->orWhere('responsible_user_id', $user->id);
            });
      }

      return $query;
   }


    public function int_project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    public function int_recurring_project_activity(): BelongsTo
    {
        return $this->belongsTo(RecurringProjectActivity::class, 'recurring_project_activity_id');
    }

    public function int_risks(): BelongsToMany
    {
        return $this->belongsToMany(ProjectRisk::class, 'project_risk_project_activities', 'project_activity_id', 'project_risk_id')->distinct();
    }

    public function int_work_packages(): BelongsToMany
    {
        return $this->belongsToMany(ProjectWorkPackage::class, 'project_work_package_activities', 'project_activity_id', 'project_work_package_id');
    }
}
