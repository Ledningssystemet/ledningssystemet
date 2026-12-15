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
        Schema::dropIfExists('project_risk_controls');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::create('project_risk_controls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_risk_id')->constrained()->onDelete('cascade');
            $table->foreignId('control_id')->constrained()->onDelete('cascade');
            $table->timestamps();
        });
    }
};
