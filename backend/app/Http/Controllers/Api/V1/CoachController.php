<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\Student;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CoachController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        $batchIds = $this->visibleBatches($user)->pluck('batches.id');
        $studentIds = DB::table('batch_students')->whereIn('batch_id', $batchIds)->distinct()->pluck('student_id');
        $todayAttendance = Attendance::query()->whereIn('batch_id', $batchIds)->whereDate('attendance_date', today());

        return response()->json(['data' => [
            'assigned_batches' => $batchIds->count(),
            'assigned_students' => $studentIds->count(),
            'present_today' => (clone $todayAttendance)->where('status', 'present')->count(),
            'absent_today' => (clone $todayAttendance)->where('status', 'absent')->count(),
            'late_today' => (clone $todayAttendance)->where('status', 'late')->count(),
            'next_session' => null,
        ]]);
    }

    public function batches(Request $request): JsonResponse
    {
        $batches = $this->visibleBatches($request->user())->with('sport:id,name')->orderBy('name')->get();

        return response()->json(['data' => $batches->map(fn (Batch $batch): array => [
            'id' => $batch->id,
            'name' => $batch->name,
            'sport' => $batch->sport?->name,
            'branch_name' => $batch->branch_name,
            'course_level' => $batch->course_level,
        ])]);
    }

    public function students(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'batch_id' => ['nullable', 'integer', 'exists:batches,id'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $query = $this->visibleStudents($request->user())
            ->with(['sport:id,name', 'batches:id,name,sport_id,branch_name,course_level']);

        if (! empty($validated['batch_id'])) {
            abort_unless($this->canAccessBatch($request, (int) $validated['batch_id']), 404);
            $query->whereHas('batches', fn (Builder $batches) => $batches->whereKey($validated['batch_id']));
        }

        if (! empty($validated['search'])) {
            $search = $validated['search'];
            $query->where(fn (Builder $students) => $students
                ->where('name', 'like', "%{$search}%")
                ->orWhere('student_id', 'like', "%{$search}%"));
        }

        $students = $query->orderBy('name')->paginate(20);
        $students->getCollection()->transform(fn (Student $student): array => $this->studentPayload($student));

        return response()->json(['data' => $students]);
    }

    public function showStudent(Request $request, int $id): JsonResponse
    {
        $student = $this->visibleStudents($request->user())
            ->with(['sport:id,name', 'batches:id,name,sport_id,branch_name,course_level'])
            ->findOrFail($id);

        return response()->json(['data' => $this->studentPayload($student)]);
    }

    public function attendanceStudents(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => ['required', 'integer', 'exists:batches,id'],
            'date' => ['required', 'date'],
        ]);
        $batchId = (int) $validated['batch_id'];
        abort_unless($this->canAccessBatch($request, $batchId), 404);

        $batch = Batch::query()->with(['students' => function (BelongsToMany $students) use ($validated): void {
            $students->where('students.is_active', true)->with(['sport:id,name']);
        }])->findOrFail($batchId);

        $attendance = Attendance::query()
            ->where('batch_id', $batchId)
            ->whereDate('attendance_date', $validated['date'])
            ->get()->keyBy('student_id');

        return response()->json(['data' => [
            'batch' => ['id' => $batch->id, 'name' => $batch->name],
            'date' => $validated['date'],
            'students' => $batch->students->map(fn (Student $student): array => [
                'id' => $student->id,
                'student_id' => $student->student_id,
                'name' => $student->name,
                'sport' => $student->sport?->name,
                'attendance_status' => $attendance->get($student->id)?->status,
            ]),
        ]]);
    }

    public function storeAttendance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'records' => ['required', 'array', 'min:1', 'max:200'],
            'records.*.batch_id' => ['required', 'integer', 'exists:batches,id'],
            'records.*.student_id' => ['required', 'integer', 'exists:students,id'],
            'records.*.date' => ['required', 'date'],
            'records.*.status' => ['required', 'in:present,absent,late'],
            'records.*.arrival_time' => ['nullable', 'date_format:H:i'],
            'records.*.absence_reason' => ['nullable', 'string', 'max:500'],
            'records.*.coach_remarks' => ['nullable', 'string', 'max:500'],
        ]);

        $saved = DB::transaction(function () use ($validated, $request): int {
            foreach ($validated['records'] as $record) {
                $batchId = (int) $record['batch_id'];
                abort_unless($this->canAccessBatch($request, $batchId), 404);
                abort_unless(Batch::query()->whereKey($batchId)->whereHas('students', fn (Builder $students) => $students->whereKey($record['student_id']))->exists(), 422, 'Student is not assigned to this batch.');

                Attendance::query()->updateOrCreate(
                    ['batch_id' => $batchId, 'student_id' => $record['student_id'], 'attendance_date' => $record['date']],
                    [
                        'marked_by' => $request->user()->id,
                        'status' => $record['status'],
                        'arrival_time' => $record['arrival_time'] ?? null,
                        'absence_reason' => $record['absence_reason'] ?? null,
                        'coach_remarks' => $record['coach_remarks'] ?? null,
                    ]
                );
            }

            return count($validated['records']);
        });

        return response()->json(['message' => 'Attendance saved.', 'saved' => $saved]);
    }

    public function attendanceHistory(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => ['nullable', 'integer', 'exists:batches,id'],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $batchIds = $this->visibleBatches($request->user())->pluck('batches.id');
        $query = Attendance::query()->with(['student:id,student_id,name', 'batch:id,name'])
            ->whereIn('batch_id', $batchIds);

        foreach (['batch_id', 'student_id'] as $filter) {
            if (! empty($validated[$filter])) $query->where($filter, $validated[$filter]);
        }
        if (! empty($validated['date_from'])) $query->whereDate('attendance_date', '>=', $validated['date_from']);
        if (! empty($validated['date_to'])) $query->whereDate('attendance_date', '<=', $validated['date_to']);

        return response()->json(['data' => $query->latest('attendance_date')->paginate(30)]);
    }

    private function visibleBatches($user): Builder
    {
        $query = Batch::query()->where('is_active', true);
        if ($user->role === 'coach') {
            $query->whereHas('coaches', fn (Builder $coaches) => $coaches->where('users.id', $user->id));
        }
        return $query;
    }

    private function visibleStudents($user): Builder
    {
        $query = Student::query()->where('is_active', true);
        if ($user->role === 'coach') {
            $batchIds = $this->visibleBatches($user)->select('batches.id');
            $query->whereHas('batches', fn (Builder $batches) => $batches->whereIn('batches.id', $batchIds));
        }
        return $query;
    }

    private function canAccessBatch(Request $request, int $batchId): bool
    {
        if ($request->user()->role === 'sports_incharge') return Batch::query()->whereKey($batchId)->exists();
        return $request->user()->batches()->where('batches.id', $batchId)->exists();
    }

    private function studentPayload(Student $student): array
    {
        $batch = $student->batches->first();

        return [
            'id' => $student->id,
            'student_id' => $student->student_id,
            'name' => $student->name,
            'date_of_birth' => $student->date_of_birth?->toDateString(),
            'gender' => $student->gender,
            'sport' => $student->sport ? ['id' => $student->sport->id, 'name' => $student->sport->name] : null,
            'branch' => $student->branch_name,
            'batch' => $batch ? ['id' => $batch->id, 'name' => $batch->name] : null,
            'course' => $student->course_name,
            'course_level' => $student->course_level,
            'admission_date' => $student->admission_date?->toDateString(),
            'status' => $student->is_active ? 'active' : 'inactive',
        ];
    }
}
