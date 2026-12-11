<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParentFeedback extends Model
{
    protected $table = 'parent_feedback';
    protected $fillable = ['student_id', 'parent_name', 'category', 'description', 'rating', 'coach_response', 'status', 'responded_by', 'submitted_at'];
    protected function casts(): array { return ['rating' => 'integer', 'submitted_at' => 'datetime']; }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function responder(): BelongsTo { return $this->belongsTo(User::class, 'responded_by'); }
}
