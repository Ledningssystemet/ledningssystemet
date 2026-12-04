<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
   /**
    * Run the migrations.
    */
   public function up(): void
   {
      // Change name of table compliance_evaluation_requirement_findings to compliance_evaluation_findings
      DB::statement('ALTER TABLE compliance_evaluation_requirement_findings RENAME TO compliance_evaluation_findings');

      // Add morphTo relation to compliance_evaluation_findings table.
      Schema::table('compliance_evaluation_findings', function (Blueprint $table) {
         $table->string('findable_type')->nullable();
         $table->unsignedBigInteger('findable_id')->nullable();
         $table->index(['findable_type', 'findable_id']);
      });

      // Convert existing compliance_evaluation_requirement_id to findable_type and findable_id
      DB::statement('UPDATE compliance_evaluation_findings SET findable_type = "Ledningssystemet\\\\Ledningssystemet\\\\Models\\\\ComplianceEvaluationRequirement", findable_id = compliance_evaluation_requirement_id');

      // Remove compliance_evaluation_requirement_id column from compliance_evaluation_findings table
      Schema::table('compliance_evaluation_findings', function (Blueprint $table) {
         $table->dropForeign('cerfcerid');
         $table->dropColumn('compliance_evaluation_requirement_id');
      });

      // Add include_requirements to compliance_evaluation_requirement_source table
      Schema::table('compliance_evaluation_requirement_source', function (Blueprint $table) {
         $table->text('note')->nullable();
         $table->boolean('include_requirements')->default(true);
         $table->boolean('evaluated')->default(false);
         $table->boolean('applicable')->default(true);
      });

      // Create compliance_evaluation_scopes table
      Schema::create('compliance_evaluation_scopes', function (Blueprint $table) {
         $table->id();
         $table->unsignedBigInteger('compliance_evaluation_id');
         $table->string('scopeable_type');
         $table->unsignedBigInteger('scopeable_id');
         $table->timestamps();
         $table->index(['scopeable_type', 'scopeable_id']);
         $table->foreign('compliance_evaluation_id')->references('id')->on('compliance_evaluations')->cascadeOnUpdate()->cascadeOnDelete();
      });

      Schema::table('compliance_evaluation_findings', function (Blueprint $table) {
         $table->unsignedBigInteger('compliance_evaluation_scope_id')->nullable();
         $table->foreign('compliance_evaluation_scope_id', 'cef_scope_fk')
            ->references('id')->on('compliance_evaluation_scopes')->nullOnDelete()->cascadeOnUpdate();
      });
   }

   /**
    * Reverse the migrations.
    */
   public function down(): void
   {
      Schema::table('compliance_evaluation_findings', function (Blueprint $table) {
         $table->dropForeign('cef_scope_fk');
         $table->dropColumn('compliance_evaluation_scope_id');
      });
      Schema::dropIfExists('compliance_evaluation_scopes');
      Schema::table('compliance_evaluation_requirement_source', function (Blueprint $table) {
         $table->dropColumn(['note', 'include_requirements', 'evaluated', 'applicable']);
      });
      Schema::table('compliance_evaluation_findings', function (Blueprint $table) {
         $table->unsignedBigInteger('compliance_evaluation_requirement_id')->nullable();
         $table->foreign('compliance_evaluation_requirement_id', 'cerfcerid')->references('id')->on('compliance_evaluation_requirement')->cascadeOnUpdate()->cascadeOnDelete();
      });
      DB::statement('UPDATE compliance_evaluation_findings SET compliance_evaluation_requirement_id = findable_id WHERE findable_type = "Ledningssystemet\\\\Ledningssystemet\\\\Models\\\\ComplianceEvaluationRequirement"');
      Schema::table('compliance_evaluation_findings', function (Blueprint $table) {
         $table->dropColumn(['findable_type', 'findable_id']);
      });
      DB::statement('ALTER TABLE compliance_evaluation_findings RENAME TO compliance_evaluation_requirement_findings');
   }
};
