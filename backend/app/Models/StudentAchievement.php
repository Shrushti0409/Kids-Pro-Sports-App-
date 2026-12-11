<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StudentAchievement extends Model
{
    protected $fillable = ['tournament_id', 'student_id', 'created_by', 'achievement', 'position', 'medal_type', 'certificate_details', 'award_details', 'achievement_date'];
    protected function casts(): array { return ['achievement_date' => 'date']; }
    public function tournament(): BelongsTo { return $this->belongsTo(Tournament::class); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function certificates(): HasMany { return $this->hasMany(AchievementCertificate::class); }
}
