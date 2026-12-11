<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('performance_assessments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('batch_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->enum('assessment_type', ['weekly', 'monthly', 'final']);
            $table->date('assessment_date')->index();
            $table->decimal('maximum_score', 7, 2)->default(100);
            $table->decimal('overall_score', 7, 2)->default(0);
            $table->string('grade', 20)->nullable();
            $table->string('coach_remarks', 1000)->nullable();
            $table->timestamps();
            $table->index(['student_id', 'assessment_date']);
        });

        Schema::create('performance_marks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('performance_assessment_id')->constrained()->cascadeOnDelete();
            $table->string('parameter', 100);
            $table->decimal('maximum_marks', 7, 2);
            $table->decimal('obtained_marks', 7, 2);
            $table->string('coach_remarks', 500)->nullable();
            $table->timestamps();
            $table->unique(['performance_assessment_id', 'parameter']);
        });

        Schema::create('promotion_criteria', function (Blueprint $table): void {
            $table->id();
            $table->string('from_level', 50);
            $table->string('to_level', 50);
            $table->unsignedSmallInteger('minimum_duration_days')->default(0);
            $table->decimal('minimum_attendance_percent', 5, 2)->default(50);
            $table->decimal('minimum_performance_percent', 5, 2)->default(50);
            $table->boolean('requires_coach_recommendation')->default(true);
            $table->boolean('requires_parent_approval')->default(false);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->unique(['from_level', 'to_level']);
        });

        Schema::create('student_promotions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('recommended_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('from_level', 50);
            $table->string('to_level', 50);
            $table->enum('status', ['pending', 'recommended', 'approved', 'rejected', 'completed'])->default('pending');
            $table->enum('parent_approval_status', ['not_required', 'pending', 'approved', 'rejected'])->default('not_required');
            $table->text('coach_notes')->nullable();
            $table->timestamp('recommended_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['student_id', 'status']);
        });

        Schema::create('training_contents', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('sport_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 180);
            $table->enum('category', ['daily_activity', 'practice_photo', 'practice_video', 'sports_tip', 'motivational']);
            $table->date('training_date')->nullable()->index();
            $table->text('description')->nullable();
            $table->text('objectives')->nullable();
            $table->text('instructions')->nullable();
            $table->string('media_path', 500)->nullable();
            $table->string('media_mime', 100)->nullable();
            $table->unsignedBigInteger('media_bytes')->nullable();
            $table->enum('status', ['draft', 'published'])->default('draft')->index();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        Schema::create('diet_plans', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('sport_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 180);
            $table->string('age_group', 60)->nullable();
            $table->string('weight_group', 60)->nullable();
            $table->string('goal', 180)->nullable();
            $table->text('description')->nullable();
            $table->text('instructions')->nullable();
            $table->string('remarks', 500)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('diet_meals', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('diet_plan_id')->constrained()->cascadeOnDelete();
            $table->string('meal_name', 80);
            $table->string('food_name', 180);
            $table->string('quantity', 80)->nullable();
            $table->string('timing', 80)->nullable();
            $table->text('nutritional_notes')->nullable();
            $table->text('instructions')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('diet_assignments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('diet_plan_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('assigned_by')->constrained('users')->restrictOnDelete();
            $table->date('active_from')->nullable();
            $table->date('active_until')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->index(['student_id', 'is_active']);
            $table->index(['batch_id', 'is_active']);
        });

        Schema::create('parent_meeting_notes', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('parent_name', 160)->nullable();
            $table->date('meeting_date')->index();
            $table->time('meeting_time')->nullable();
            $table->string('meeting_type', 80)->nullable();
            $table->text('discussion')->nullable();
            $table->text('student_progress')->nullable();
            $table->text('parent_concerns')->nullable();
            $table->text('coach_suggestions')->nullable();
            $table->date('follow_up_date')->nullable();
            $table->timestamps();
        });

        Schema::create('coach_visit_records', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('student_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->restrictOnDelete();
            $table->date('visit_date')->index();
            $table->string('purpose', 180);
            $table->text('observation_notes')->nullable();
            $table->text('action_taken')->nullable();
            $table->boolean('follow_up_required')->default(false);
            $table->date('follow_up_date')->nullable();
            $table->timestamps();
        });

        Schema::create('parent_feedback', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->string('parent_name', 160)->nullable();
            $table->string('category', 100)->nullable();
            $table->text('description');
            $table->unsignedTinyInteger('rating')->nullable();
            $table->text('coach_response')->nullable();
            $table->enum('status', ['open', 'responded', 'resolved'])->default('open')->index();
            $table->foreignId('responded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('student_feedback', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->date('feedback_date')->index();
            $table->text('training_experience')->nullable();
            $table->text('coach_feedback')->nullable();
            $table->text('suggestions')->nullable();
            $table->text('improvement_areas')->nullable();
            $table->timestamps();
        });

        Schema::create('tournaments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('sport_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 180);
            $table->enum('competition_level', ['district', 'state', 'national']);
            $table->string('venue', 180)->nullable();
            $table->date('start_date')->index();
            $table->date('end_date')->nullable();
            $table->string('organizing_authority', 180)->nullable();
            $table->date('registration_deadline')->nullable();
            $table->text('description')->nullable();
            $table->enum('status', ['draft', 'open', 'closed', 'completed', 'cancelled'])->default('draft')->index();
            $table->timestamps();
        });

        Schema::create('tournament_participants', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->string('sport_category', 100)->nullable();
            $table->string('event_details', 180)->nullable();
            $table->enum('status', ['selected', 'registered', 'participated', 'withdrawn'])->default('selected')->index();
            $table->timestamps();
            $table->unique(['tournament_id', 'student_id']);
        });

        Schema::create('tournament_matches', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('match_name', 180);
            $table->dateTime('match_date')->index();
            $table->string('venue', 180)->nullable();
            $table->string('opponent_team', 180)->nullable();
            $table->string('category', 100)->nullable();
            $table->string('result', 100)->nullable();
            $table->string('score', 80)->nullable();
            $table->text('coach_remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('student_achievements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('achievement', 180);
            $table->string('position', 80)->nullable();
            $table->string('medal_type', 40)->nullable();
            $table->text('certificate_details')->nullable();
            $table->text('award_details')->nullable();
            $table->date('achievement_date')->index();
            $table->timestamps();
        });

        Schema::create('achievement_certificates', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('student_achievement_id')->constrained()->cascadeOnDelete();
            $table->string('title', 180);
            $table->date('issue_date')->nullable();
            $table->string('file_path', 500)->nullable();
            $table->timestamps();
        });

        Schema::create('coach_notifications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 180);
            $table->text('body')->nullable();
            $table->string('type', 80)->nullable();
            $table->json('data')->nullable();
            $table->timestamp('read_at')->nullable()->index();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coach_notifications');
        Schema::dropIfExists('achievement_certificates');
        Schema::dropIfExists('student_achievements');
        Schema::dropIfExists('tournament_matches');
        Schema::dropIfExists('tournament_participants');
        Schema::dropIfExists('tournaments');
        Schema::dropIfExists('student_feedback');
        Schema::dropIfExists('parent_feedback');
        Schema::dropIfExists('coach_visit_records');
        Schema::dropIfExists('parent_meeting_notes');
        Schema::dropIfExists('diet_assignments');
        Schema::dropIfExists('diet_meals');
        Schema::dropIfExists('diet_plans');
        Schema::dropIfExists('training_contents');
        Schema::dropIfExists('student_promotions');
        Schema::dropIfExists('promotion_criteria');
        Schema::dropIfExists('performance_marks');
        Schema::dropIfExists('performance_assessments');
    }
};
