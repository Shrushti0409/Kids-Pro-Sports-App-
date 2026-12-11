<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sports', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 100)->unique();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('batches', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 120);
            $table->foreignId('sport_id')->constrained()->restrictOnDelete();
            $table->string('branch_name', 120)->nullable()->index();
            $table->string('course_level', 50)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->unique(['name', 'sport_id', 'branch_name']);
        });

        Schema::create('students', function (Blueprint $table): void {
            $table->id();
            $table->string('student_id', 60)->unique();
            $table->string('name', 160)->index();
            $table->date('date_of_birth')->nullable();
            $table->string('gender', 30)->nullable();
            $table->foreignId('sport_id')->nullable()->constrained()->nullOnDelete();
            $table->string('branch_name', 120)->nullable()->index();
            $table->string('course_name', 120)->nullable();
            $table->string('course_level', 50)->nullable();
            $table->date('admission_date')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('batch_students', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('batch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->date('assigned_at')->nullable();
            $table->timestamps();
            $table->unique(['batch_id', 'student_id']);
            $table->index(['student_id', 'batch_id']);
        });

        Schema::create('batch_coaches', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('batch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['batch_id', 'user_id']);
            $table->index(['user_id', 'batch_id']);
        });

        Schema::create('attendances', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('batch_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('marked_by')->constrained('users')->restrictOnDelete();
            $table->date('attendance_date');
            $table->enum('status', ['present', 'absent', 'late']);
            $table->time('arrival_time')->nullable();
            $table->string('absence_reason', 500)->nullable();
            $table->string('coach_remarks', 500)->nullable();
            $table->timestamps();
            $table->unique(['batch_id', 'student_id', 'attendance_date']);
            $table->index(['attendance_date', 'batch_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
        Schema::dropIfExists('batch_coaches');
        Schema::dropIfExists('batch_students');
        Schema::dropIfExists('students');
        Schema::dropIfExists('batches');
        Schema::dropIfExists('sports');
    }
};
