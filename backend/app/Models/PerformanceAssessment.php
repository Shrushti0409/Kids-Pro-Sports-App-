<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PerformanceAssessment extends Model
{
    protected $fillable = ['student_id', 'batch_id', 'created_by', 'assessment_type', 'assessment_date', 'maximum_score', 'overall_score', 'grade', 'coach_remarks'];

    protected function casts(): array { return ['assessment_date' => 'date', 'maximum_score' => 'decimal:2', 'overall_score' => 'decimal:2']; }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function marks(): HasMany { return $this->hasMany(PerformanceMark::class); }
}
