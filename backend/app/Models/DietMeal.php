<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DietMeal extends Model
{
    protected $fillable = ['diet_plan_id', 'meal_name', 'food_name', 'quantity', 'timing', 'nutritional_notes', 'instructions', 'sort_order'];
    public function plan(): BelongsTo { return $this->belongsTo(DietPlan::class, 'diet_plan_id'); }
}
