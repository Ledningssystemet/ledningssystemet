<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {

       // Rename column compliance_evaluation_requirement_finding_id to compliance_evaluation_finding_id
       // Rename index if it exists
       Schema::table('findings', function (Blueprint $table) {
           $table->renameIndex('findings_compliance_evaluation_requirement_finding_id_foreign', 'findings_compliance_evaluation_finding_id_foreign');
           $table->renameColumn('compliance_evaluation_requirement_finding_id', 'compliance_evaluation_finding_id');
       });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
       Schema::table('findings', function (Blueprint $table) {
           $table->renameColumn('compliance_evaluation_finding_id', 'compliance_evaluation_requirement_finding_id');
          $table->renameIndex('findings_compliance_evaluation_finding_id_foreign', 'findings_compliance_evaluation_requirement_finding_id_foreign');
       });
    }
};
