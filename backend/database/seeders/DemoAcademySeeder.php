<?php

namespace Database\Seeders;

use App\Models\Batch;
use App\Models\Sport;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class DemoAcademySeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('Demo data may only be seeded in the local environment.');
        }

        $incharge = User::query()->updateOrCreate(
            ['email' => 'incharge@kidspro.test'],
            ['name' => 'Demo Sports Incharge', 'password' => 'ChangeMe123!', 'role' => 'sports_incharge', 'is_active' => true]
        );
        $coach = User::query()->updateOrCreate(
            ['email' => 'coach@kidspro.test'],
            ['name' => 'Demo Coach', 'password' => 'ChangeMe123!', 'role' => 'coach', 'is_active' => true]
        );

        $sport = Sport::query()->firstOrCreate(['name' => 'Football'], ['is_active' => true]);
        $batch = Batch::query()->firstOrCreate(
            ['name' => 'U12 Squad', 'sport_id' => $sport->id, 'branch_name' => 'Demo Branch'],
            ['course_level' => 'L1', 'is_active' => true]
        );
        $batch->coaches()->syncWithoutDetaching([$coach->id]);

        $student = Student::query()->firstOrCreate(
            ['student_id' => 'DEMO-001'],
            ['name' => 'Demo Athlete', 'date_of_birth' => '2014-06-15', 'gender' => 'unspecified', 'sport_id' => $sport->id, 'branch_name' => 'Demo Branch', 'course_name' => 'Football Foundations', 'course_level' => 'L1', 'admission_date' => today(), 'is_active' => true]
        );
        $batch->students()->syncWithoutDetaching([$student->id]);

        $this->command?->info('Local demo accounts: coach@kidspro.test and incharge@kidspro.test.');
        $this->command?->warn('Development password for both demo accounts: ChangeMe123!');
    }
}
