<?php

namespace Ledningssystemet\Ledningssystemet\Support;

use Ledningssystemet\Ledningssystemet\Models;

class UserDashboard
{
    public function __construct(private Models\User $user) {}

    public function data(string $section): array
    {
        return match ($section) {
            'todos' => ['todos' => $this->todos()],
            'objectives' => ['objectives' => $this->objectives()],
            'performance' => ['performance' => $this->performance()],
            'risks' => $this->risks(),
            'processes' => ['processes' => $this->processes()],
            default => abort(422, __('Invalid dashboard section')),
        };
    }

    private function objectives(): array
    {
        $processesEnabled = Modules::active('processes');
        $objectives = [];
        if ($processesEnabled && $this->user->can('viewAny', Models\Objective::class)) {
            $departmentIds = $this->user->int_departments()->pluck('departments.id')->all();
            $objectives = Models\Objective::whereNull('archived_at')
                ->where(function ($query) use ($departmentIds) {
                    $query->whereNull('department_id');
                    if ($departmentIds) {
                        $query->orWhereIn('department_id', $departmentIds);
                    }
                })
                ->with([
                    'int_objective_process_performance_metrics.int_process_performance_metric.int_latest_report',
                ])
                ->orderBy('name')
                ->get([
                    'id', 'name', 'description', 'responsible_user_id', 'due', 'archived_at', 'department_id',
                ])
                ->filter(fn ($objective) => $this->user->can('view', $objective))
                ->values();
            $departmentIds = $objectives->pluck('department_id')->filter()->unique();
            $departmentNames = $departmentIds->isNotEmpty()
                ? Models\Department::whereIn('id', $departmentIds)->pluck('name', 'id')
                : collect();
            $objectives = $objectives
                ->map(function ($objective) use ($departmentNames) {
                    $metricProgress = $this->objectiveMetricProgress($objective);
                    $objective->unsetRelation('int_objective_process_performance_metrics');
                    return [
                        ...$objective->setAppends(['status', 'ontarget', 'acceptable', 'unacceptable'])->toArray(),
                        'departmentName' => $departmentNames->get($objective->department_id),
                        'metricProgress' => $metricProgress,
                        'progress' => $metricProgress
                            ? (int) round(array_sum(array_column($metricProgress, 'progress')) / count($metricProgress))
                            : null,
                    ];
                })
                ->values()
                ->all();
        }
        return $objectives;
    }

    private function performance(): array
    {
        $canViewCompanyWide = $this->user->can('viewAny', Models\ProcessPerformanceMetric::class);
        if (! Modules::active('processes') || ! $canViewCompanyWide) {
            return [];
        }

        $departmentIds = $this->user->int_departments()->pluck('departments.id')->all();
        $processes = Models\Process::query()
            ->where(function ($query) use ($departmentIds, $canViewCompanyWide) {
                if ($departmentIds) {
                    $query->whereIn('department_id', $departmentIds);
                }
                if ($canViewCompanyWide) {
                    $query->orWhereNull('department_id');
                }
            })
            ->whereHas('int_process_performance_metrics', fn ($query) => $query->whereNull('archived_at'))
            ->with([
                'int_department',
                'int_process_performance_metrics' => fn ($query) => $query
                    ->whereNull('archived_at')
                    ->with(['int_process_performance_metric_reports' => fn ($reports) => $reports
                        ->orderByDesc('reporting_date_at')
                        ->limit(20)]),
            ])
            ->orderBy('name')
            ->get();

        $performance = [];
        foreach ($processes as $process) {
            foreach ($process->int_process_performance_metrics as $metric) {
                if ($this->user->cannot('view', $metric)) {
                    continue;
                }

                $reports = $metric->int_process_performance_metric_reports
                    ->sortBy('reporting_date_at')
                    ->values()
                    ->map(function ($report) use ($metric) {
                        $report->setRelation('int_process_performance_metric', $metric);
                        return [
                            'date' => $report->reporting_date_at,
                            'value' => (float) $report->calculatedvalue,
                            'comment' => $report->comment,
                        ];
                    })
                    ->all();
                $lastReport = $reports ? $reports[array_key_last($reports)] : null;

                $performance[] = [
                    'id' => $process->id.'-'.$metric->id,
                    'name' => $metric->name,
                    'processName' => $this->user->can('view', $process) ? $process->name : null,
                    'departmentName' => $process->int_department?->name,
                    'quantitative' => (bool) $metric->quantitative,
                    'unit' => $metric->unit,
                    'precision' => (int) $metric->precision,
                    'reports' => $reports,
                    'lastReport' => $lastReport,
                ];
            }
        }

        return $performance;
    }

    private function risks(): array
    {
        $risks = Models\Risk::where('riskowner_id', $this->user->id)
            ->whereNull('replacedby_id')
            ->get()
            ->filter(fn ($risk) => $this->user->can('view', $risk))
            ->map(fn ($risk) => [
                'assessed_at' => $risk->assessed_at,
                'probability_id' => $risk->probability_id,
                'consequence_id' => $risk->consequence_id,
            ])
            ->values()->all();

        return ['riskMatrix' => $this->riskMatrix($risks)];
    }

    private function processes(): array
    {
        return Modules::active('processes') && $this->user->can('viewAny', Models\Process::class)
            ? Models\Process::with('int_department')->orderBy('name')->get()
                ->filter(fn ($process) => $this->user->can('view', $process))
                ->map(fn ($process) => [
                    'id' => $process->id,
                    'name' => $process->name,
                    'department' => $process->int_department?->name,
                    'isstartprocess' => (bool) $process->isstartprocess,
                    'updated_at' => $process->updated_at?->toISOString(),
                    'canEdit' => $this->user->can('update', $process),
                ])->values()->all()
            : [];
    }

    private function objectiveMetricProgress(Models\Objective $objective): array
    {
        $progress = [];
        foreach ($objective->int_objective_process_performance_metrics as $link) {
            $metric = $link->int_process_performance_metric;
            $report = $metric?->int_process_performance_metric_reports->first();
            $name = $metric?->name ?? $link->name;
            $current = $report ? (float) $report->calculatedvalue : null;
            $target = $link->targetvalue !== null ? (float) $link->targetvalue : null;
            $acceptable = $link->acceptablevalue !== null ? (float) $link->acceptablevalue : null;

            $value = 0;
            if ($metric && $current !== null && $target !== null && $acceptable !== null) {
                if ($metric->biggerisbetter) {
                    if ($current >= $target) {
                        $value = 100;
                    } elseif ($current >= $acceptable) {
                        $range = $target - $acceptable;
                        $value = $range != 0.0
                            ? 50 + (50 * ($current - $acceptable) / $range)
                            : 50;
                    } elseif ($current < $acceptable) {
                        $value = 0;
                    }
                } else {
                    if ($current <= $target) {
                        $value = 100;
                    } elseif ($current <= $acceptable) {
                        $range = $acceptable - $target;
                        $value = $range != 0.0
                            ? 50 + (50 * ($acceptable - $current) / $range)
                            : 50;
                    } elseif ($current > $acceptable) {
                        $value = 0;
                    }
                }
            }

            $progress[] = [
                'name' => $name,
                'progress' => (int) round(max(0, min(100, $value))),
                'tone' => $value >= 100 ? 'good' : ($value >= 50 ? 'warning' : 'bad'),
            ];
        }

        usort($progress, fn (array $left, array $right) =>
            $right['progress'] <=> $left['progress']
        );

        return $progress;
    }

    private function riskMatrix(array $risks): array
    {
        $assessed = collect($risks)->whereNotNull('assessed_at');

        $probabilities = Models\ProbabilityLevel::orderByDesc('ordinal')->get(['id', 'name', 'ordinal']);
        $consequences = Models\ConsequenceLevel::orderBy('ordinal')->get(['id', 'name', 'ordinal']);
        $cells = [];
        foreach ($probabilities as $probability) {
            foreach ($consequences as $consequence) {
                $level = Models\RiskLevel::getRiskLevel($probability, $consequence);
                $cells[] = [
                    'probabilityId' => $probability->id,
                    'consequenceId' => $consequence->id,
                    'level' => $level?->name,
                    'color' => $level?->color,
                    'count' => $assessed->where('probability_id', $probability->id)->where('consequence_id', $consequence->id)->count(),
                    ...($level ? ['href' => url()->query('/assessment/riskregister', ['jtFilter' => ['riskregister' => [
                        'risk_level_id' => $level->id,
                        'riskowner_id' => $this->user->id,
                        'department_id' => -1,
                        'showapproved' => 1,
                        'showdraft' => 0,
                    ]]])] : []),
                ];
            }
        }

        return [
            'probabilities' => $probabilities->map->only(['id', 'name'])->all(),
            'consequences' => $consequences->map->only(['id', 'name'])->all(),
            'cells' => $cells,
        ];
    }

    private function assigned(string $model, array $columns, array $appends): array
    {
        if ($this->user->cannot('viewAny', $model)) {
            return [];
        }

        return $model::where('responsible_user_id', $this->user->id)
            ->whereNull('archived_at')->orderBy('name')->get($columns)
            ->filter(fn ($item) => $this->user->can('view', $item))
            ->map(fn ($item) => $item->setAppends($appends)->toArray())
            ->values()->all();
    }

    private function todos(): array
    {
        $rows = [];
        $limit = now()->addMonth()->toDateString();
        $sources = [
            [Models\ProjectActivity::class, 'responsible_user_id', 'completed_at', 'Project activities', '/app/projects'],
            [Models\Activity::class, 'responsible_user_id', 'completed_at', 'Activities', '/user/activities'],
            [Models\ControlAction::class, 'responsible_id', 'finished_at', 'Control actions', '/user/controlactions'],
        ];
        foreach ($sources as [$model, $owner, $finished, $category, $path]) {
            $items = $model::where($owner, $this->user->id)->whereNull($finished)
                ->where('due', '<', $limit)->orderBy('due')->get();
            foreach ($items as $item) {
                if ($this->user->cannot('view', $item)) {
                    continue;
                }
                $projectActivity = $item instanceof Models\ProjectActivity;
                $tableId = $item instanceof Models\ControlAction ? 'controlactionstable' : 'activitiestable';
                $subName = null;
                $subUrl = null;
                if ($projectActivity) {
                    $project = $item->int_project;
                    $subName = $project?->name;
                    if ($project && $this->user->can('view', $project)) {
                        $subUrl = url()->query('/app/projects', ['project' => $project->id]);
                    }
                } elseif ($item instanceof Models\ControlAction) {
                    $control = $item->int_control;
                    $subName = $control?->name;
                    if ($control && $this->user->can('view', $control)) {
                        $subUrl = url()->query('/inventory/controls', ['jtId' => ['controlstable' => $control->id]]);
                    }
                }
                $rows[] = [
                    'id' => class_basename($model).'-'.$item->id,
                    'category' => __($category),
                    'name' => $item->name,
                    'subName' => $subName,
                    'subUrl' => $subUrl,
                    'due' => substr((string) $item->due, 0, 10),
                    'count' => 1,
                    'level' => substr((string) $item->due, 0, 10) < now()->toDateString() ? 'danger' : 'warning',
                    'url' => url()->query($path, $projectActivity
                        ? ['project' => $item->project_id, 'tab' => 'activities']
                        : ['jtId' => [$tableId => $item->id]]),
                ];
            }
        }

        $sections = [
            'My contributions' => [Models\LibraryDocument::class],
            'Inventory' => [
                Models\RequirementSource::class, Models\Process::class, Models\InformationType::class,
                Models\Asset::class, Models\Customer::class, Models\Supplier::class, Models\Agreement::class,
                Models\Control::class, Models\ProcessSustainabilityAspect::class, Models\Chemical::class,
            ],
            'Assess and mitigate' => [
                Models\Risk::class, Models\ComplianceEvaluation::class, Models\Finding::class, Models\Incident::class,
            ],
            'Measure and improve' => [Models\ProcessPerformanceMetric::class, Models\Objective::class],
            'Employee management' => [Models\Employee::class, Models\EmployeeRole::class, Models\Competence::class],
            'System settings' => [Models\Site::class, Models\Department::class, Models\Role::class],
        ];
        foreach ($sections as $category => $models) {
            foreach ($models as $model) {
                foreach ($model::getItemsStatus(null, $this->user, true) as $index => $issue) {
                    if (($issue['count'] ?? 0) <= 0) {
                        continue;
                    }
                    $rows[] = [
                        'id' => class_basename($model).'-status-'.$index,
                        'category' => __($category),
                        'name' => $issue['text'],
                        'due' => null,
                        'count' => $issue['count'],
                        'level' => $issue['level'],
                        'url' => $issue['url'],
                    ];
                }
            }
        }

        return $rows;
    }
}
