<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStaffRole
{
    public function handle(Request $request, Closure $next): Response
    {
        $role = $request->user()?->role;

        if (! in_array($role, ['coach', 'sports_incharge'], true)) {
            return response()->json(['message' => 'This staff account is not authorized for the mobile panel.'], 403);
        }

        return $next($request);
    }
}
