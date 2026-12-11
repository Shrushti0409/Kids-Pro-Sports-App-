<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParentMeetingNote extends Model
{
    protected $fillable = ['student_id', 'created_by', 'parent_name', 'meeting_date', 'meeting_time', 'meeting_type', 'discussion', 'student_progress', 'parent_concerns', 'coach_suggestions', 'follow_up_date'];
    protected function casts(): array { return ['meeting_date' => 'date', 'follow_up_date' => 'date']; }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
}
