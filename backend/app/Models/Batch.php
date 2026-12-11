<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Batch extends Model
{
    protected $fillable = ['name', 'sport_id', 'branch_name', 'course_level', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function sport(): BelongsTo
    {
        return $this->belongsTo(Sport::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'batch_students')->withTimestamps()->withPivot('assigned_at');
    }

    public function coaches(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'batch_coaches')->withTimestamps();
    }
}
