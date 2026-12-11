<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Batch;
use App\Models\Sport;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MobileApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_coach_can_sign_in_and_get_staff_identity(): void
    {
        User::factory()->create([
            'name' => 'Coach One',
            'email' => 'coach@example.test',
            'password' => 'Passw0rd!Test',
            'role' => 'coach',
            'is_active' => true,
        ]);

        $login = $this->postJson('/api/v1/auth/login', [
            'identifier' => 'coach@example.test',
            'password' => 'Passw0rd!Test',
        ])->assertOk()->assertJsonPath('user.role', 'coach');

        $this->withToken($login->json('token'))
            ->getJson('/api/v1/auth/user')
            ->assertOk()
            ->assertJsonPath('user.email', 'coach@example.test');
    }

    public function test_coach_cannot_read_a_student_outside_assigned_batches(): void
    {
        $coach = User::factory()->create(['role' => 'coach']);
        $sport = Sport::create(['name' => 'Tennis']);
        $assignedBatch = Batch::create(['name' => 'Assigned', 'sport_id' => $sport->id, 'is_active' => true]);
        $otherBatch = Batch::create(['name' => 'Other', 'sport_id' => $sport->id, 'is_active' => true]);
        $assignedBatch->coaches()->attach($coach->id);

        $assignedStudent = Student::create(['student_id' => 'A-1', 'name' => 'Assigned Player', 'sport_id' => $sport->id, 'is_active' => true]);
        $otherStudent = Student::create(['student_id' => 'B-1', 'name' => 'Private Player', 'sport_id' => $sport->id, 'is_active' => true]);
        $assignedBatch->students()->attach($assignedStudent->id);
        $otherBatch->students()->attach($otherStudent->id);

        $this->actingAs($coach, 'sanctum')
            ->getJson("/api/v1/coach/students/{$otherStudent->id}")
            ->assertNotFound();

        $this->actingAs($coach, 'sanctum')
            ->getJson("/api/v1/coach/students/{$assignedStudent->id}")
            ->assertOk()
            ->assertJsonPath('data.student_id', 'A-1');
    }

    public function test_coach_can_load_students_for_attendance(): void
    {
        $coach = User::factory()->create(['role' => 'coach']);
        $sport = Sport::create(['name' => 'Basketball']);
        $batch = Batch::create(['name' => 'Evening', 'sport_id' => $sport->id, 'is_active' => true]);
        $batch->coaches()->attach($coach->id);
        $student = Student::create(['student_id' => 'BB-1', 'name' => 'Basketball Player', 'sport_id' => $sport->id, 'is_active' => true]);
        $batch->students()->attach($student->id);

        $this->actingAs($coach, 'sanctum')
            ->getJson("/api/v1/coach/attendance/students?batch_id={$batch->id}&date=2026-12-07")
            ->assertOk()
            ->assertJsonPath('data.students.0.student_id', 'BB-1')
            ->assertJsonPath('data.students.0.attendance_status', null);
    }

    public function test_bulk_attendance_is_idempotent_for_batch_student_and_date(): void
    {
        $coach = User::factory()->create(['role' => 'coach']);
        $sport = Sport::create(['name' => 'Swimming']);
        $batch = Batch::create(['name' => 'Morning', 'sport_id' => $sport->id, 'is_active' => true]);
        $batch->coaches()->attach($coach->id);
        $student = Student::create(['student_id' => 'SW-1', 'name' => 'Demo Swimmer', 'sport_id' => $sport->id, 'is_active' => true]);
        $batch->students()->attach($student->id);
        $payload = ['records' => [[
            'batch_id' => $batch->id,
            'student_id' => $student->id,
            'date' => '2026-12-05',
            'status' => 'present',
        ]]];

        $this->actingAs($coach, 'sanctum')->postJson('/api/v1/coach/attendance', $payload)->assertOk();
        $payload['records'][0]['status'] = 'late';
        $this->actingAs($coach, 'sanctum')->postJson('/api/v1/coach/attendance', $payload)->assertOk();

        $this->assertSame(1, Attendance::query()->count());
        $this->assertDatabaseHas('attendances', ['student_id' => $student->id, 'status' => 'late']);
    }
}
