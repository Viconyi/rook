<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\TodoController;
use App\Http\Controllers\Api\AttachmentController;

Route::prefix('v1')->group(function () {
    Route::post('auth/login', [AuthController::class, 'login']);
    Route::post('auth/register', [AuthController::class, 'register']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::apiResource('patients', PatientController::class);
        Route::post('patients/{patient}/todos', [TodoController::class, 'store']);
        Route::patch('todos/{todo}/complete', [TodoController::class, 'complete']);
        Route::patch('todos/{todo}/revert', [TodoController::class, 'revert']);
        Route::post('attachments', [AttachmentController::class, 'upload']);
        Route::post('auth/logout', [AuthController::class, 'logout']);
    });
});
