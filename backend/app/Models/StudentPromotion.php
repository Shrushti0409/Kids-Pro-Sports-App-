<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentPromotion extends Model
{
    protected $fillable = ['student_id', 'recommended_by', 'from_level', 'to_level', 'status', 'parent_approval_status', 'coach_notes', 'recommended_at', 'completed_at'];
    protected function casts(): array { return ['recommended_at' => 'datetime', 'completed_at' => 'datetime']; }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function recommender(): BelongsTo { return $this->belongsTo(User::class, 'recommended_by'); }
}
