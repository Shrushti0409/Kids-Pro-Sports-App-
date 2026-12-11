<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PerformanceMark extends Model
{
    protected $fillable = ['performance_assessment_id', 'parameter', 'maximum_marks', 'obtained_marks', 'coach_remarks'];
    protected function casts(): array { return ['maximum_marks' => 'decimal:2', 'obtained_marks' => 'decimal:2']; }
    public function assessment(): BelongsTo { return $this->belongsTo(PerformanceAssessment::class, 'performance_assessment_id'); }
}
