<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CoachNotification;
use App\Models\CoachVisitRecord;
use App\Models\DietPlan;
use App\Models\ParentFeedback;
use App\Models\ParentMeetingNote;
use App\Models\PerformanceAssessment;
use App\Models\StudentPromotion;
use App\Models\Tournament;
use App\Models\TrainingContent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CoachModuleController extends Controller
{
    public function index(Request $request, string $module): JsonResponse
    {
        $user = $request->user();
        $batchIds = $this->visibleBatchIds($user);
        $studentIds = DB::table('batch_students')->whereIn('batch_id', $batchIds)->distinct()->pluck('student_id');

        $result = match ($module) {
            'performance' => $this->performance($user, $studentIds),
            'promotions' => $this->promotions($user, $studentIds),
            'training' => $this->training($user, $batchIds),
            'diet-plans' => $this->dietPlans($user, $batchIds, $studentIds),
            'feedback' => $this->feedback($user, $studentIds),
            'tournaments' => $this->tournaments($user, $studentIds),
            'notifications' => CoachNotification::query()->where('user_id', $user->id)->latest()->paginate(20),
            default => null,
        };

        if ($result === null) return response()->json(['message' => 'Module not found.'], 404);
        return response()->json(['data' => $result]);
    }

    private function performance($user, Collection $studentIds)
    {
        return PerformanceAssessment::query()
            ->with(['student:id,student_id,name', 'batch:id,name', 'marks'])
            ->when($user->role === 'coach', fn (Builder $query) => $query->whereIn('student_id', $studentIds))
            ->latest('assessment_date')->paginate(20);
    }

    private function promotions($user, Collection $studentIds)
    {
        return StudentPromotion::query()
            ->with(['student:id,student_id,name'])
            ->when($user->role === 'coach', fn (Builder $query) => $query->whereIn('student_id', $studentIds))
            ->latest()->paginate(20);
    }

    private function training($user, Collection $batchIds)
    {
        return TrainingContent::query()
            ->with(['sport:id,name', 'batch:id,name', 'creator:id,name'])
            ->where(function (Builder $query) use ($user, $batchIds): void {
                $query->where('status', 'published')
                    ->orWhere('created_by', $user->id)
                    ->orWhereIn('batch_id', $batchIds);
            })
            ->latest()->paginate(20);
    }

    private function dietPlans($user, Collection $batchIds, Collection $studentIds)
    {
        return DietPlan::query()->with(['sport:id,name', 'meals', 'assignments' => function ($query) use ($batchIds, $studentIds): void {
            $query->where(fn ($assignments) => $assignments->whereIn('batch_id', $batchIds)->orWhereIn('student_id', $studentIds));
        }])->where('is_active', true)
            ->where(function (Builder $query) use ($user, $batchIds, $studentIds): void {
                $query->where('created_by', $user->id)
                    ->orWhereHas('assignments', fn (Builder $assignments) => $assignments
                        ->whereIn('batch_id', $batchIds)->orWhereIn('student_id', $studentIds));
                if ($user->role === 'sports_incharge') $query->orWhereHas('assignments');
            })->latest()->paginate(20);
    }

    private function feedback($user, Collection $studentIds): Collection
    {
        $meetings = ParentMeetingNote::query()
            ->with('student:id,student_id,name')
            ->when($user->role === 'coach', fn (Builder $query) => $query->whereIn('student_id', $studentIds))
            ->latest('meeting_date')->limit(30)->get()
            ->map(fn (ParentMeetingNote $item): array => ['id' => 'meeting-'.$item->id, 'title' => 'Parent meeting · '.$item->student?->name, 'description' => $item->discussion, 'category' => 'meeting', 'date' => $item->meeting_date?->toDateString()]);

        $feedback = ParentFeedback::query()
            ->with('student:id,student_id,name')
            ->when($user->role === 'coach', fn (Builder $query) => $query->whereIn('student_id', $studentIds))
            ->latest('submitted_at')->limit(30)->get()
            ->map(fn (ParentFeedback $item): array => ['id' => 'feedback-'.$item->id, 'title' => 'Parent feedback · '.$item->student?->name, 'description' => $item->description, 'category' => $item->category, 'status' => $item->status, 'rating' => $item->rating, 'date' => $item->submitted_at?->toDateString()]);

        $visits = CoachVisitRecord::query()
            ->with(['student:id,student_id,name', 'batch:id,name'])
            ->when($user->role === 'coach', fn (Builder $query) => $query->where(function (Builder $visible) use ($studentIds, $user): void {
                $visible->whereIn('student_id', $studentIds)->orWhereHas('batch.coaches', fn (Builder $coaches) => $coaches->where('users.id', $user->id));
            }))
            ->latest('visit_date')->limit(30)->get()
            ->map(fn (CoachVisitRecord $item): array => ['id' => 'visit-'.$item->id, 'title' => 'Coach visit · '.($item->student?->name ?? $item->batch?->name), 'description' => $item->observation_notes, 'category' => $item->purpose, 'date' => $item->visit_date?->toDateString()]);

        return $meetings->concat($feedback)->concat($visits)->sortByDesc('date')->values();
    }

    private function tournaments($user, Collection $studentIds)
    {
        return Tournament::query()->with(['sport:id,name'])
            ->when($user->role === 'coach', fn (Builder $query) => $query->where(function (Builder $visible) use ($studentIds): void {
                $visible->whereIn('status', ['open', 'completed'])
                    ->orWhereHas('participants', fn (Builder $participants) => $participants->whereIn('student_id', $studentIds));
            }))
            ->orderByDesc('start_date')->paginate(20);
    }

    private function visibleBatchIds($user): Collection
    {
        $query = DB::table('batches')->where('is_active', true);
        if ($user->role === 'coach') {
            $query->join('batch_coaches', 'batch_coaches.batch_id', '=', 'batches.id')->where('batch_coaches.user_id', $user->id);
        }
        return $query->pluck('batches.id')->unique()->values();
    }
}
