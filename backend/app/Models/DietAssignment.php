<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DietAssignment extends Model
{
    protected $fillable = ['diet_plan_id', 'student_id', 'batch_id', 'assigned_by', 'active_from', 'active_until', 'is_active'];
    protected function casts(): array { return ['active_from' => 'date', 'active_until' => 'date', 'is_active' => 'boolean']; }
    public function plan(): BelongsTo { return $this->belongsTo(DietPlan::class, 'diet_plan_id'); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
    public function assigner(): BelongsTo { return $this->belongsTo(User::class, 'assigned_by'); }
}
