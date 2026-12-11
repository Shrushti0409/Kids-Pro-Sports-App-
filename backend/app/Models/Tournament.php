<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Tournament extends Model
{
    protected $fillable = ['created_by', 'sport_id', 'name', 'competition_level', 'venue', 'start_date', 'end_date', 'organizing_authority', 'registration_deadline', 'description', 'status'];
    protected function casts(): array { return ['start_date' => 'date', 'end_date' => 'date', 'registration_deadline' => 'date']; }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function sport(): BelongsTo { return $this->belongsTo(Sport::class); }
    public function participants(): HasMany { return $this->hasMany(TournamentParticipant::class); }
    public function matches(): HasMany { return $this->hasMany(TournamentMatch::class); }
    public function achievements(): HasMany { return $this->hasMany(StudentAchievement::class); }
}
