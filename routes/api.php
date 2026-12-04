<?php

use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\AssessmentSettingsController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\DataProcessingTableController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\DocumentManagementTableController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\LegacyTableController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\ReportCentralController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\SwaggerController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\TableController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\Api\TagController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\DocumentController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\StatusController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\SystemSettingsController;
use Ledningssystemet\Ledningssystemet\Http\Middleware\NoStore;
use Ledningssystemet\Ledningssystemet\Models\Department;
use Ledningssystemet\Ledningssystemet\Models\LibraryDocument;
use Ledningssystemet\Ledningssystemet\Models\RiskLevel;
use Ledningssystemet\Ledningssystemet\Models\User;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Ledningssystemet\Ledningssystemet\Http\Middleware\ModuleEnabled;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| is assigned the "api" middleware group. Enjoy building your API!
|
*/

// API v1 routes
Route::prefix('v1')->group(function () {

    Route::get('/settings', [SystemSettingsController::class, 'show'])
        ->middleware(NoStore::class)->name('api.v1.settings.show');
    Route::put('/settings', [SystemSettingsController::class, 'update'])->name('api.v1.settings.update');
    Route::patch('/settings/modules/{module}', [SystemSettingsController::class, 'updateModule'])->name('api.v1.settings.modules.update');

    Route::get('/swagger', [SwaggerController::class, 'index'])
        ->middleware('web')
        ->withoutMiddleware(\Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful::class)
        ->name('api.v1.swagger');

    /* Status controller routes */
    Route::get('/getstatus', function () {
        return StatusController::getStatus();
    });

    Route::middleware(ModuleEnabled::class.':gdpr')->group(function () {
        /* Data processing register routes */
        Route::get('/processDataProcessingRegister/controller', function () {
            return DataProcessingTableController::getControllerItems();
        });
        Route::get('/processDataProcessingRegister/processorprocess', function () {
            return DataProcessingTableController::getProcessorItems(false);
        });
        Route::get('/processDataProcessingRegister/processorcustomer', function () {
            return DataProcessingTableController::getProcessorItems(true);
        });
    });

    Route::middleware(ModuleEnabled::class.':archival')->group(function () {
        /* Data processing register routes */
        Route::get('/documentManagementPlan', function () {
            return DocumentManagementTableController::getItems();
        });
    });

    Route::middleware(ModuleEnabled::class.':processes')->group(function () {
        // Download
        Route::get('/LibraryDocument/{document}/download', function (LibraryDocument $document) {
            if ($document->contentlength == 0) {
                abort(404);
            }
            header('Content-Type: '.(($document->contenttype == 'ledningssystemet/document') ? 'application/pdf' : $document->contenttype));
            header('Content-Disposition: attachment; filename="'.$document->filename.'"');
            header('Content-Length: '.$document->contentlength);
            exit($document->filecontent);
        })->where('document', '\d+')->withoutMiddleware(['jsononly']);
    });

    /* Report central routes */
    Route::get('/ReportCentral/{reporttype}/{id}', function ($reporttype, $objid) {
        if (method_exists((new ReportCentralController), $reporttype)) {
            return ReportCentralController::$reporttype($objid);
        } else {
            abort(404);
        }
    })->where('reporttype', '\w+')->where('id', '\d+')->withoutMiddleware(['jsononly']);

    /* Risk level mappings */
    Route::get('/RiskAssessmentSettings/riskmappings', function () {
        if (Auth::user()->cannot('index', RiskLevel::class)) {
            abort(403);
        }

        return (new AssessmentSettingsController)->getriskmappings();
    });

    // Save assessment levels
    Route::post('/RiskAssessmentSettings', function () {
        if (Auth::user()->cannot('create', RiskLevel::class)) {
            abort(403);
        }

        return (new AssessmentSettingsController)->saverisklevels();
    });

    Route::get('/listsources/riskowners', function () {
        Gate::authorize('create', \Ledningssystemet\Ledningssystemet\Models\Risk::class);

        $users = User::whereHas('int_access_groups', function ($query) {
            $query->whereNotNull('risk_level_id');
        })->orderBy('name')->get(['id', 'name']);

        return response()->json(collect([['id' => null, 'name' => __('None')]])
            ->concat($users->map(fn ($user) => ['id' => $user->id, 'name' => $user->name])));
    });
});

// API v1 item routes
Route::prefix('v1/items')->group(function () {
    // Index function
    Route::get('/{model}', [LegacyTableController::class, 'index'])->where('model', '[a-zA-Z]+')->name('api.v1.items.index');

    // View function
    Route::get('/{model}/{id}', [LegacyTableController::class, 'show'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->name('api.v1.items.view');

    // Create function
    Route::post('/{model}', [LegacyTableController::class, 'create'])->where('model', '[a-zA-Z]+')->name('api.v1.items.create');

    // Update function
    Route::patch('/{model}/{id}', [LegacyTableController::class, 'update'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->name('api.v1.items.update');

    // Delete function
    Route::delete('/{model}/{id}', [LegacyTableController::class, 'delete'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->name('api.v1.items.delete');

    // Custom action call
    Route::any('/{model}/{id}/{action}', [LegacyTableController::class, 'customAction'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->where('action', '[a-zA-Z]+')->withoutMiddleware(['jsononly'])->name('api.v1.items.custom-action');

    // Get object tags
    Route::get('/getTags/{model}/{id}', function ($model, $id) {
        return (new TagController)->getTags($model, $id);
    })->where('model', '[a-zA-Z]+')->where('id', '[A-Za-z_\d]+');

    // Get object tags
    Route::get('/getAllTags/{model}/{id}', function ($model, $id) {
        return (new TagController)->getAllTags($model, $id);
    })->where('model', '[a-zA-Z]+')->where('id', '[A-Za-z_\d]+');

    // Set object tags
    Route::post('/setTags/{model}/{id}', function ($model, $id) {
        return (new TagController)->setTags($model, $id);
    })->where('model', '[a-zA-Z]+')->where('id', '[A-Za-z_\d]+');
});

// API v1 item routes
Route::prefix('v1/crud')->group(function () {
    // Index function
    Route::get('/{model}', [TableController::class, 'index'])->where('model', '[a-zA-Z]+')->name('api.v1.crud.index');

    // View function
    Route::get('/{model}/{id}', [TableController::class, 'show'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->name('api.v1.crud.view');

    // Create function
    Route::post('/{model}', [TableController::class, 'create'])->where('model', '[a-zA-Z]+')->name('api.v1.crud.create');

    // Update function
    Route::patch('/{model}/{id}', [TableController::class, 'update'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->name('api.v1.crud.update');

    // Delete function
    Route::delete('/{model}/{id}', [TableController::class, 'delete'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->name('api.v1.crud.delete');

    // Custom action call
    Route::any('/{model}/{id}/{action}', [TableController::class, 'customAction'])->where('model', '[a-zA-Z]+')->where('id', '\d+')->where('action', '[a-zA-Z]+')->withoutMiddleware(['jsononly'])->name('api.v1.crud.custom-action');
});

/* Document controller routes */
Route::prefix('v1/documentcontroller')->group(function () {
    Route::get('/{template}/{model}/{id}', function ($template, $model, $id) {
        // Load requested model
        $classname = !str_contains($model, '\\') && is_subclass_of('Ledningssystemet\\Ledningssystemet\\Models\\'.$model, \Illuminate\Database\Eloquent\Model::class) ? 'Ledningssystemet\\Ledningssystemet\\Models\\'.$model : null;
        if (! $classname) {
            abort(404);
        }

        $modelobj = $classname::findOrFail($id);

        // Authorize user
        if (! Gate::allows('view', $modelobj)) {
            abort(403);
        }

        // Validate that the template exists
        $templatepath = resource_path('templates/xslt/'.$model.'/'.$template.'.xslt');
        if (! file_exists($templatepath)) {
            abort(404);
        }

        $xslt = simplexml_load_file($templatepath);
        if ($xslt === false) {
            abort(404);
        }

        $docxml = DocumentController::generateXml($modelobj, $xslt);

        $pdfdata = DocumentController::generatePdf($docxml, $xslt->asXML(), false);
        if (! $pdfdata) {
            abort(404);
        }

        header('Content-Type: application/pdf');
        header('Content-Disposition: attachment; filename="document.pdf"');
        header('Content-Length: '.strlen($pdfdata));
        exit($pdfdata);

    })
        ->where('model', '[a-zA-Z]+')
        ->where('id', '[A-Za-z_\d]+')
        ->where('template', '[a-zA-Z0.9_]+')
        ->withoutMiddleware(['jsononly']);
});

/* Get the current user permissions - used for react frontend applications in order to display available permissions */
Route::get('/v1/permissions', function () {
   return response()->json([
      'permissions' => auth()->user()->getAllPermissions()->pluck('name')->values(),
      'currentUserId' => auth()->id(),
      'pages' => [
         'projects' => [
            'canView' => Gate::allows('viewAny', \Ledningssystemet\Ledningssystemet\Models\Project::class),
            'canCreate' => Gate::allows('create', \Ledningssystemet\Ledningssystemet\Models\Project::class),
         ],
         'ghgcalculator' => [
            'enabled' => \Ledningssystemet\Ledningssystemet\Support\Modules::active('processes'),
            'canView' => Gate::allows('index', \Ledningssystemet\Ledningssystemet\Models\GhgFactor::class),
         ],
         'complianceevaluations' => [
            'canView' => Gate::allows('viewAny', \Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluation::class),
            'canCreate' => Gate::allows('create', \Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluation::class),
            'canCreateFinding' => Gate::allows('create', \Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluationFinding::class),
            'findingsEnabled' => \Ledningssystemet\Ledningssystemet\Support\Modules::active('finding'),
         ],
      ],
   ]);
})->middleware(NoStore::class)->name('api.v1.permissions.index');

/* Impersonation routes */
Route::prefix('v1/impersonation')->group(function () {
   Route::post('/start/{user}', [\Ledningssystemet\Ledningssystemet\Http\Controllers\ImpersonationController::class, 'start'])
      ->where('user', '\d+')
      ->middleware('permission:superadmin.edit')
      ->name('api.v1.impersonation.start');

   Route::post('/stop', [\Ledningssystemet\Ledningssystemet\Http\Controllers\ImpersonationController::class, 'stop'])
      ->withoutMiddleware(['usersenabled', 'mfa.enforced'])
      ->name('api.v1.impersonation.stop');

})->middleware('auth:sanctum');
