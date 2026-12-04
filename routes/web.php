<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Http\Request;
use Ledningssystemet\Ledningssystemet\Http\Controllers\AppPageController;
use Ledningssystemet\Ledningssystemet\Http\Controllers\SystemSettingsController;
use Ledningssystemet\Ledningssystemet\Http\Middleware\LogPasswordResetAttempt;
use Ledningssystemet\Ledningssystemet\Http\Middleware\ModuleEnabled;
use Ledningssystemet\Ledningssystemet\Http\Middleware\PasswordResetAccess;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

Route::group(['namespace' => 'Ledningssystemet\Ledningssystemet\Http\Controllers'], function()
{
   // Unauthenticated routes
   Route::group(['middleware' => ['guest']], function()
   {
     /**
      * Authentication-related routes
      */
      // Login
      Route::get('/login', [\Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\LoginController::class, 'show'])->name('login');
      Route::post('/login', [\Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::class, 'store']);
       
      // SSO login
      Route::get('/ssologin', function () {
         return app(\Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\SsoController::class)->redirect('azure');
      })->name('ssologin');
      Route::get('/oauthcallback', function (\Illuminate\Http\Request $request) {
         return app(\Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\SsoController::class)->callback($request, 'azure');
      })->name('oauthcallback');
      Route::get('/sso/{provider}', 'Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\SsoController@redirect')->where('provider', 'azure|google')->name('sso.redirect');
      Route::get('/sso/{provider}/callback', 'Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\SsoController@callback')->where('provider', 'azure|google')->name('sso.callback');
       
      if(config('ledningssystemet.mfa_enabled'))
      {
         Route::get('/two-factor-challenge', 'Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\TwoFactorChallengeController@create')->name('two-factor.login');
         Route::post('/two-factor-challenge', 'Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\TwoFactorChallengeController@store');
      }
   });

   Route::middleware(LogPasswordResetAttempt::class)->group(function () {
      Route::middleware(PasswordResetAccess::class)->group(function () {
         Route::get('/forgot-password', [\Laravel\Fortify\Http\Controllers\PasswordResetLinkController::class, 'create'])->name('password.request');
         Route::post('/forgot-password', [\Laravel\Fortify\Http\Controllers\PasswordResetLinkController::class, 'store'])->name('password.email');
         Route::get('/reset-password/{token}', [\Laravel\Fortify\Http\Controllers\NewPasswordController::class, 'create'])->name('password.reset');
         Route::post('/reset-password', [\Laravel\Fortify\Http\Controllers\NewPasswordController::class, 'store'])->name('password.update');
      });
   });

   Route::post('/auth/keepalive', function () {
      return response()->json(['ok' => true]);
   })->name('auth.keepalive');

   // Authenticated routes
   Route::group(['middleware' => ['auth', 'authproxy', 'mfa.enforced']], function()
   {
     if(config('ledningssystemet.mfa_enabled') && config('ledningssystemet.mfa_enforced'))
     {
        Route::get('/mfa-enforcement', [\Ledningssystemet\Ledningssystemet\Http\Controllers\Auth\MfaEnforcementController::class, 'index'])->withoutMiddleware(['authproxy'])->name('mfa.enforcement');
     }

      /**
      * Landing page
      */
      Route::get('/', function() { return view('start'); })->name('home'); // Home
      

      /**
      * Dashboard
      */
      Route::get('/dashboard', function() { return view('dashboard.dashboard'); }); // Dashboard

      /**
       * React application
       */
      Route::prefix('app')->name('app.')->group(function () {
         Route::get('/', function () { abort(404); });
         Route::get('/{path}', function() { return view('app'); })
            ->where('path', '.*')
            ->name('page');
      });

      /**
      * User
      */
      Route::get('/user/preferences', function() { return view('user.preferences'); }); // User preferences
      Route::post('/user/preferences', function() { return view('user.preferences'); }); // User preferences
      
      Route::middleware(ModuleEnabled::class.':staff')->group(function () {
         Route::get('/user/me', function() { return view('user.me'); }); // User info page
      });
      Route::get('/user/activities', function() { return view('assessment.activities'); }); // Display activities
      Route::get('/user/controlactions', function() { return view('user.controlactions'); }); // Display actions
      Route::get('/user/documents', function() { return view('user.documents'); }); // Display actions

      /**
      * Inventory routes
      */
      Route::middleware(ModuleEnabled::class.':processes')->group(function () {
         Route::get('/inventory/processes', function() { return view('inventory.processes'); }); // Display processes
         Route::get('/inventory/processedit/{id}',  function(string $id) { return view('inventory.processedit')->with('process', Ledningssystemet\Ledningssystemet\Models\Process::findOrFail($id)); }); // Edit process chart
         Route::post('/inventory/processedit/{id}/save', 'Ledningssystemet\Ledningssystemet\Http\Controllers\ProcessController@save');
         Route::get('/inventory/processedit/{id}/revert', 'Ledningssystemet\Ledningssystemet\Http\Controllers\ProcessController@revert');
         Route::get('/inventory/processload/{id}', 'Ledningssystemet\Ledningssystemet\Http\Controllers\ProcessController@loadxml');
      });
      
      Route::get('/inventory/customers', function() { return view('inventory.customers'); }); 
      Route::get('/inventory/requirements', function() { return view('inventory.requirements'); }); 
      Route::get('/inventory/informationtypes', function() { return view('inventory.informationtypes'); }); // Display information types
      
      Route::get('/inventory/assets', function() { return view('inventory.assets'); }); // Display assets   
      Route::middleware(ModuleEnabled::class.':supplier')->group(function () {
         Route::get('/inventory/suppliers', function() { return view('inventory.suppliers'); }); // Display suppliers   
      });
      
      Route::get('/inventory/controls', function() { return view('inventory.controls'); }); // Display controls
      Route::get('/inventory/sustainabilityaspects', function() { return view('inventory.sustainabilityaspects'); }); // Display sustainability aspect register
      Route::get('/inventory/chemicalregister', function() { return view('inventory.chemicalregister'); }); // Display chemical register
      Route::middleware(ModuleEnabled::class.':gdpr')->group(function () {
         Route::get('/inventory/dataprocessingregister', function() { return view('inventory.dataprocessingregister'); }); 
      });
      Route::middleware(ModuleEnabled::class.':archival')->group(function () {
         Route::get('/inventory/docmgmtplan', function() { return view('inventory.docmgmtplan'); });
      });
      Route::get('/inventory/agreements', function() { return view('inventory.agreements'); });
      

      /**
      * Assessment routes
      */
      Route::get('/assessment/activities', function() { return view('assessment.activities'); }); // Display activities
      Route::get('/assessment/riskregister', function() { return view('assessment.riskregister'); }); // Display risk register
      Route::get('/assessment/findings', function() { return view('assessment.findings'); }); // Display findings
      Route::get('/assessment/incidents', function() { return view('assessment.incidents'); }); // Display incidents
      Route::get('/assessment/controlactions', function() { return view('assessment.controlactions'); }); // Display actions
      Route::get('/assessment/evaluations', function (Request $request) {
         return redirect()->to(url()->query('/app/compliance-evaluations', $request->query()));
      });
      Route::get('/assessment/evaluate/{eval}', function (Request $request, \Ledningssystemet\Ledningssystemet\Models\ComplianceEvaluation $eval) {
         return redirect()->to(url()->query('/app/compliance-evaluations/'.$eval->id, $request->query()));
      });

      if(config('ledningssystemet.exchangeproxy_url'))
         Route::get('/assessment/forms', function() { return view('assessment.forms'); }); // Display forms

      /**
      * Measurement and objective routes
      */
      Route::get('/measure/riskoverview', function() { return view('measure.riskoverview'); }); // Risk overview
      Route::middleware(ModuleEnabled::class.':processes')->group(function () {
         Route::get('/measure/processperformancemetrics', function() { return view('measure.processperformancemetrics'); }); // Display metrics
         Route::get('/measure/objectives', function() { return view('measure.objectives'); }); // Display objectives
         Route::get('/measure/ghgcalculator', function (Request $request) {
            return redirect()->to(url()->query('/app/ghgcalculator', $request->query()));
         });
      });
      
      /**
      * Staff routes
      */
      Route::middleware(ModuleEnabled::class.':staff')->group(function () {
         Route::get('/staff/employees', function() { return view('staff.employees'); }); // Display personnel level information
         Route::get('/staff/roles', function() { return view('staff.roles'); }); // Display role level information
         Route::get('/staff/qualifications', function() { return view('staff.qualifications'); }); // Training, certifications and more
         Route::get('/staff/competence', function() { return view('staff.competence'); }); // Competences
      });
      
      /**
      * Management routes
      */
      Route::get('/documents/documentlibrary', function() { return view('documents.documentlibrary'); }); // Display document library

      /**
       * Application settings routes
       */
      Route::get('/appsettings/sites', function() { return view('appsettings.sites'); }); // Display sites
      Route::get('/appsettings/departments', function() { return view('appsettings.departments'); }); // Display departments
      Route::get('/appsettings/roles', function() { return view('appsettings.roles'); }); // Display roles
      Route::get('/appsettings/customproperties', function() { return view('appsettings.customproperties'); }); // Display custom properties
      Route::get('/appsettings/suppliercategories', function() { return view('appsettings.suppliercategories'); }); // Display supplier categories
      Route::get('/appsettings/projecttypes', function() { return view('appsettings.projecttypes'); }); // Display project types
      Route::get('/appsettings/meetingagendatemplates', function() { return view('appsettings.meetingagendatemplates'); }); // Display meeting agenda templates
      Route::get('/appsettings/assessment', function() { return view('appsettings.assessment'); }); // Display assessment settings
      Route::get('/appsettings/tags', function() { return view('appsettings.tags'); }); // Display tags


      if(config('ledningssystemet.exchangeproxy_url')) {
         Route::get('/appsettings/formtemplates', function () {
            return view('appsettings.formtemplates');
         }); // Display form templates

         Route::get('/appsettings/formtemplate/{formtemplate}', function (Ledningssystemet\Ledningssystemet\Models\FormTemplate $formtemplate) {
            // Return blade view with form template
            if(auth()->user()->cannot('view', $formtemplate))
               abort(403);

            return view('appsettings.formtemplate', ['template' => $formtemplate]);
         });

      }

      Route::get('/management/documenteditor/{id}', function ($id) {
         return redirect()->to(url()->query('/documents/documenteditor/'.$id, request()->query()));
      });
      Route::get('/management/documentlibrary', function () {
         return redirect()->to(url()->query('/documents/documentlibrary', request()->query()));
      });
      Route::get('/management/activities', function () {
         return redirect()->to(url()->query('/assessment/activities', request()->query()));
      });

      Route::get('/documents/documenteditor/{id}', function($id) {
         $libraryDocument = \Ledningssystemet\Ledningssystemet\Models\LibraryDocument::where('id', $id)->firstOrFail();

         // Ensure correct contenttype
         if('ledningssystemet/document' != $libraryDocument->contenttype)
            abort(404);

         // Get document version
         $version = \Ledningssystemet\Ledningssystemet\Models\DocumentVersion::where('library_document_id', $libraryDocument->id)->orderBy('major_version', 'desc')->orderBy('minor_version', 'desc')->first();
         if(null == $version)
         {
            // Only the responsible user or a coordinator can create a new version
            if((auth()->user()->id != $libraryDocument->responsible_user_id) &&
               auth()->user()->cannot('create', \Ledningssystemet\Ledningssystemet\Models\DocumentVersion::class))
               abort(403);

            $version = new \Ledningssystemet\Ledningssystemet\Models\DocumentVersion();
            $version->library_document_id = $libraryDocument->id;
            $version->save();
         }
         else if($version->minor_version == 0)
         {
            // Only the responsible user or a coordinator can create a new version
            if((auth()->user()->id != $libraryDocument->responsible_user_id) &&
               auth()->user()->cannot('create', \Ledningssystemet\Ledningssystemet\Models\DocumentVersion::class))
               abort(403);

            $newversion = $version->replicate();
            $newversion->minor_version++;
            $newversion->approved_at=null;
            $newversion->finished_at=null;
            $newversion->created_at=now();
            $newversion->save();
            $version = $newversion;
         }

         return view('documents.documenteditor', ['document' => $version]);
      })->name('documents.documenteditor'); // Display Document editor

      /**
      * System admin routes
      */
      Route::put('/systemadmin/settings', [SystemSettingsController::class, 'update']);
      Route::patch('/systemadmin/settings/modules/{module}', [SystemSettingsController::class, 'updateModule']);
      Route::get('/systemadmin/{any}', function() { return view('systemadmin'); })->where('any', '.*'); // System admin app

      /**
      * i18n
      */
      Route::get('/i18n/javascript', function() { 
         return Response::make(view('i18n.javascript'))->header('Content-Type', 'text/javascript'); }); // Translate javascript

   });   
});
