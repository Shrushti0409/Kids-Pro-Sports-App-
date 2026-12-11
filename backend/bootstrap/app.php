<?php

use App\Http\Middleware\EnsureStaffRole;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['staff' => EnsureStaffRole::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();

// Optional cache path for restricted development environments. Normal installs
// continue using the project's bootstrap directory.
if ($bootstrapPath = getenv('KPSA_BOOTSTRAP_PATH')) {
    $app->useBootstrapPath($bootstrapPath);
}

return $app;
