<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PromotionCriterion extends Model
{
    protected $fillable = ['from_level', 'to_level', 'minimum_duration_days', 'minimum_attendance_percent', 'minimum_performance_percent', 'requires_coach_recommendation', 'requires_parent_approval', 'is_active'];
    protected function casts(): array { return ['minimum_attendance_percent' => 'decimal:2', 'minimum_performance_percent' => 'decimal:2', 'requires_coach_recommendation' => 'boolean', 'requires_parent_approval' => 'boolean', 'is_active' => 'boolean']; }
}
