<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('users')) {
            throw new \RuntimeException('The users table must exist before installing MFA storage.');
        }

        foreach (['two_factor_secret', 'two_factor_recovery_codes'] as $column) {
            if (!Schema::hasColumn('users', $column)) {
                Schema::table('users', fn (Blueprint $table) => $table->text($column)->nullable());
            }
        }
        if (!Schema::hasColumn('users', 'two_factor_confirmed_at')) {
            Schema::table('users', fn (Blueprint $table) => $table->timestamp('two_factor_confirmed_at')->nullable());
        }

        if (!Schema::hasTable('trusted_devices')) {
            Schema::create('trusted_devices', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('token_hash', 64)->unique();
                $table->string('device_name')->nullable();
                $table->string('user_agent')->nullable();
                $table->string('ip_address', 45)->nullable();
                $table->timestamp('last_used_at')->nullable();
                $table->timestamp('expires_at');
                $table->timestamps();
                $table->index(['user_id', 'expires_at']);
            });
        }
    }

    public function down(): void
    {
        // Existing installations may have supplied these objects before this migration.
    }
};
