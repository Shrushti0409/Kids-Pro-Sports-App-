<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CoachController;
use App\Http\Controllers\Api\V1\CoachModuleController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

    Route::middleware(['auth:sanctum', 'staff'])->group(function (): void {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/auth/user', [AuthController::class, 'user']);

        Route::prefix('coach')->group(function (): void {
            Route::get('/dashboard', [CoachController::class, 'dashboard']);
            Route::get('/batches', [CoachController::class, 'batches']);
            Route::get('/students', [CoachController::class, 'students']);
            Route::get('/students/{id}', [CoachController::class, 'showStudent']);
            Route::get('/attendance', [CoachController::class, 'attendanceHistory']);
            Route::get('/attendance/students', [CoachController::class, 'attendanceStudents']);
            Route::post('/attendance', [CoachController::class, 'storeAttendance']);
            Route::get('/{module}', [CoachModuleController::class, 'index'])->whereIn('module', ['performance', 'promotions', 'training', 'diet-plans', 'feedback', 'tournaments', 'notifications']);
        });
    });
});
