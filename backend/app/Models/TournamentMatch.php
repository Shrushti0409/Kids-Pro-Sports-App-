<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TournamentMatch extends Model
{
    protected $fillable = ['tournament_id', 'batch_id', 'created_by', 'match_name', 'match_date', 'venue', 'opponent_team', 'category', 'result', 'score', 'coach_remarks'];
    protected function casts(): array { return ['match_date' => 'datetime']; }
    public function tournament(): BelongsTo { return $this->belongsTo(Tournament::class); }
    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
}
