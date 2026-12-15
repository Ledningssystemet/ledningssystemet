<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('projects')
            ->whereNotNull('responsible_user_id')
            ->select(['id', 'responsible_user_id'])
            ->orderBy('id')
            ->chunkById(100, function ($projects): void {
                foreach ($projects as $project) {
                    DB::table('project_user')->updateOrInsert(
                        ['project_id' => $project->id, 'user_id' => $project->responsible_user_id],
                        ['readonly' => false],
                    );
                }
            });
    }

    public function down(): void
    {
        // Keep project participant records; these are now part of project access.
    }
};
