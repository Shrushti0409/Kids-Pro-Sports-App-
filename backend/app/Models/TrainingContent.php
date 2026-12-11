<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TrainingContent extends Model
{
    protected $fillable = ['created_by', 'sport_id', 'batch_id', 'title', 'category', 'training_date', 'description', 'objectives', 'instructions', 'media_path', 'media_mime', 'media_bytes', 'status', 'published_at'];
    protected function casts(): array { return ['training_date' => 'date', 'published_at' => 'datetime', 'media_bytes' => 'integer']; }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function sport(): BelongsTo { return $this->belongsTo(Sport::class); }
    public function batch(): BelongsTo { return $this->belongsTo(Batch::class); }
}
