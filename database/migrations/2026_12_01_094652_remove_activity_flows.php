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
      Schema::table('activities', function (Blueprint $table) {
         $table->date('due')->nullable()->change();
      });

      /* Convert pending activities to activities */
      if (Schema::hasTable('pending_activities')) {
         DB::table('pending_activities')
            ->leftJoin('activity_flows', 'pending_activities.activity_flow_id', '=', 'activity_flows.id')
            ->leftJoin('activity_flow_template_items', 'pending_activities.activity_flow_template_item_id', '=', 'activity_flow_template_items.id')
            ->select(
               'activity_flow_template_items.name AS name',
               'activity_flows.started_at AS startdate',
               'activity_flow_template_items.dueoffsetdays AS offsetdays',
               DB::raw("COALESCE(pending_activities.description, '') AS description"),
               'pending_activities.responsible_user_id AS responsible_user_id'
            )
            ->orderBy('pending_activities.id')->chunk(100, function ($pendingActivities) {
            foreach ($pendingActivities as $pendingActivity) {
               DB::table('activities')->insert([
                  'name' => $pendingActivity->name,
                  'due' => $pendingActivity->startdate === null ? date("Y-m-d") : date("Y-m-d", strtotime("+".$pendingActivity->offsetdays." DAYS", strtotime($pendingActivity->startdate))),
                  'description' => $pendingActivity->description,
                  'responsible_user_id' => $pendingActivity->responsible_user_id,
                  'created_at' => now(),
                  'updated_at' => now(),
               ]);
            }
         });
      }

      /* Drop the activity_flow_id and activity_flow_template_item_id columns from activities table */
      Schema::table('activities', function (Blueprint $table) {
         $table->dropForeign(['activity_flow_id']);
         $table->dropColumn('activity_flow_id');
         $table->dropForeign(['activity_flow_template_item_id']);
         $table->dropColumn('activity_flow_template_item_id');
      });

      /* Drop the pending_activities table */
      Schema::dropIfExists('pending_activities');

      /* Drop the activity_flows table */
      Schema::dropIfExists('activity_flows');

      /* Drop the activity_flow_template_items table */
      Schema::dropIfExists('activity_flow_template_items');

      /* Drop the activity_flow_templates table */
      Schema::dropIfExists('activity_flow_templates');
   }

   /**
    * Reverse the migrations.
    */
   public function down(): void
   {
      // It is not possible to reverse this migration as the dropped columns and foreign keys cannot be restored without data loss.
      throw new \RuntimeException('This migration cannot be reversed as the dropped columns and foreign keys cannot be restored without data loss.');
   }
};
