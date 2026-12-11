<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AchievementCertificate extends Model
{
    protected $fillable = ['student_achievement_id', 'title', 'issue_date', 'file_path'];
    protected function casts(): array { return ['issue_date' => 'date']; }
    public function achievement(): BelongsTo { return $this->belongsTo(StudentAchievement::class, 'student_achievement_id'); }
}
