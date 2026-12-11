<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DietPlan extends Model
{
    protected $fillable = ['created_by', 'sport_id', 'name', 'age_group', 'weight_group', 'goal', 'description', 'instructions', 'remarks', 'is_active'];
    protected function casts(): array { return ['is_active' => 'boolean']; }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function sport(): BelongsTo { return $this->belongsTo(Sport::class); }
    public function meals(): HasMany { return $this->hasMany(DietMeal::class)->orderBy('sort_order'); }
    public function assignments(): HasMany { return $this->hasMany(DietAssignment::class); }
}
