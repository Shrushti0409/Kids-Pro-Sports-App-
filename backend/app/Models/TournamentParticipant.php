<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TournamentParticipant extends Model
{
    protected $fillable = ['tournament_id', 'student_id', 'sport_category', 'event_details', 'status'];
    public function tournament(): BelongsTo { return $this->belongsTo(Tournament::class); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
}
