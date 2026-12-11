<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentFeedback extends Model
{
    protected $fillable = ['student_id', 'created_by', 'feedback_date', 'training_experience', 'coach_feedback', 'suggestions', 'improvement_areas'];
    protected function casts(): array { return ['feedback_date' => 'date']; }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
}
