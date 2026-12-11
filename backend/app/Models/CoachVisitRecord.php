<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoachVisitRecord extends Model
{
    protected $fillable = ['created_by', 'student_id', 'batch_id', 'visit_date', 'purpose', 'observation_notes', 'action_taken', 'follow_up_required', 'follow_up_date'];
    protected function casts(): array { return ['visit_date' => 'date', 'follow_up_date' => 'date', 'follow_up_required' => 'boolean']; }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
}
