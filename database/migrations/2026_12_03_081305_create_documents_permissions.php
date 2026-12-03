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
       DB::transaction(function () {
          // Create new permissions for documents
          $insertIds = [];
          $insertIds[] = DB::table('permissions')->insertGetId(
             ['name' => 'documents.read', 'guard_name' => 'web', 'created_at' => now(), 'updated_at' => now()]
          );
          $insertIds[] = DB::table('permissions')->insertGetId(
             ['name' => 'documents.edit', 'guard_name' => 'web', 'created_at' => now(), 'updated_at' => now()]
          );

          // Get all access_group_permissions for appsettings.edit
          foreach(DB::table('access_group_permissions')
                     ->leftJoin('permissions', 'access_group_permissions.permission_id', '=', 'permissions.id')
                     ->where('permissions.name', '=', 'appsettings.edit')
                     ->get() as $access_group_permission) {

             DB::table('access_group_permissions')->insert([
                  'access_group_id' => $access_group_permission->access_group_id,
                  'permission_id' => $insertIds[0], // documents.read
                  'created_at' => now(),
                  'updated_at' => now()
             ]);

               DB::table('access_group_permissions')->insert([
                     'access_group_id' => $access_group_permission->access_group_id,
                     'permission_id' => $insertIds[1], // documents.edit
                     'created_at' => now(),
                     'updated_at' => now()
               ]);
          }
       });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
         DB::table('permissions')->whereIn('name', ['documents.read', 'documents.edit'])->delete();
    }
};
