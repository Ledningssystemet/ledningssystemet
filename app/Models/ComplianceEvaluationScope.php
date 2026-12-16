<?php

namespace Ledningssystemet\Ledningssystemet\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Database\Eloquent\Model;

class ComplianceEvaluationScope extends Model
{
    protected $fillable = [
        'compliance_evaluation_id',
        'scopeable_type',
        'scopeable_id',
    ];

    protected $visible = [
        'id',
        'compliance_evaluation_id',
        'scopeable_type',
        'scopeable_id',
        'created_at',
        'updated_at',
    ];

    protected static function booted(): void
    {
        static::saving(function (self $scope): void {
            Validator::make($scope->getAttributes(), $scope->getValidationRules())->validate();

            $scopeableClass = $scope->scopeable_type;
            $scopeable = $scopeableClass::find($scope->scopeable_id);
            if (!$scopeable) {
                abort(422, __('The selected scope does not exist'));
            }

            if (!request()->user() || request()->user()->cannot('view', $scopeable)) {
                abort(403);
            }

            if ($scope->exists && $scope->isDirty(['compliance_evaluation_id', 'scopeable_type', 'scopeable_id'])) {
                if (ComplianceEvaluation::findOrFail($scope->getOriginal('compliance_evaluation_id'))->finished) {
                    abort(400, __('A finished evaluation cannot be changed'));
                }
                if (ComplianceEvaluationFinding::where('compliance_evaluation_scope_id', $scope->id)->exists()) {
                    abort(400, __('A scope used by observations cannot be changed'));
                }
            }

            if ($scope->int_compliance_evaluation->finished) {
                abort(400, __('A finished evaluation cannot be changed'));
            }
        });

        static::deleting(function (self $scope): void {
            if ($scope->int_compliance_evaluation->finished) {
                abort(400, __('A finished evaluation cannot be changed'));
            }
            if (ComplianceEvaluationFinding::where('compliance_evaluation_scope_id', $scope->id)->exists()) {
                abort(400, __('A scope used by observations cannot be changed'));
            }
        });
    }

    public function getValidationRules(): array
    {
        return [
            'compliance_evaluation_id' => ['required', 'exists:compliance_evaluations,id'],
            'scopeable_type' => [
                'required',
                Rule::in([Site::class, Asset::class, Process::class, Department::class,
                    InformationType::class, Supplier::class, ProcessActivity::class, Customer::class]),
            ],
            'scopeable_id' => ['required', 'integer', 'min:1'],
        ];
    }

    public function int_compliance_evaluation(): BelongsTo
    {
        return $this->belongsTo(ComplianceEvaluation::class, 'compliance_evaluation_id');
    }

    public function scopeable(): MorphTo
    {
        return $this->morphTo();
    }
}
