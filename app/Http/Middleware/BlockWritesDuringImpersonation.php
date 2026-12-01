<?php

namespace Ledningssystemet\Ledningssystemet\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class BlockWritesDuringImpersonation
{
   public function handle(Request $request, Closure $next): Response
   {
      if (session()->has('impersonator_id')) {
         $isStopRoute = $request->routeIs('api.v1.impersonation.stop');
         $isMutatingMethod = in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true);
         $isProtectedOperation = $request->routeIs(
            'api.v1.items.custom-action',
            'api.v1.crud.custom-action',
            'management.documenteditor'
         );

         if (($isMutatingMethod || $isProtectedOperation) && ! $isStopRoute) {
            if ($request->expectsJson()) {
               return response()->json([
                  'message' => 'Write protected mode: changes are disabled during user impersonation.',
               ], 403);
            }

            return back()->withErrors([
               'impersonation' => 'You cannot save or modify data while impersonating another user.',
            ]);
         }
      }

      return $next($request);
   }
}