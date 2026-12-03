<?php

namespace Ledningssystemet\Ledningssystemet\Http\Controllers;

use Illuminate\Support\Facades\Auth;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Ledningssystemet\Ledningssystemet\Models\User;
use Illuminate\Support\Facades\Log;

class ImpersonationController extends Controller
{
   public function start(Request $request, User $user): JsonResponse
   {
      $currentUser = Auth::user();

      // If no user is authenticated, abort with 403
      if (! $currentUser || ! $request->hasSession() || Auth::guard('web')->id() !== $currentUser->getAuthIdentifier()) {
         Log::critical('Unauthorized impersonation attempt: No authenticated user.');
         abort(403);
      }

      // If already in impersonation mode, prevent starting a new impersonation
      if(session()->has('impersonator_id')) {
         Log::error('Unauthorized impersonation attempt: Already in impersonation mode.');
         abort(403);
      }

      // If the current user is not a superadmin, abort
      if($currentUser->cannot('superadmin.edit')) {
         Log::critical('Unauthorized impersonation attempt by user ' . $currentUser->name . ' (ID: ' . $currentUser->id . ').');
         abort(403);
      }

      if ($currentUser->is($user) || ! $user->enabled) {
         abort(422, __('The selected user cannot be impersonated.'));
      }

      // Save current user's ID in the session to allow returning to their account later
      session()->put('impersonator_id', $currentUser->id);

      // Perform logging
      Log::info('User ' . $currentUser->name . ' is impersonating user ' . $user->name);

      // Login as the impersonated user
      Auth::guard('web')->login($user);

      return response()->json(['message' => __('Impersonation started.')]);
   }

   public function stop(Request $request): JsonResponse
   {
      if (! $request->hasSession() || ! $request->user()
         || Auth::guard('web')->id() !== $request->user()->getAuthIdentifier()) {
         abort(403);
      }

      $impersonatorId = session()->get('impersonator_id');

      if (! $impersonatorId) {
         Log::critical('Unauthorized impersonation attempt: User ' . auth()->user()->name . ' tried to stop impersonation without a valid impersonator ID in session.');
         abort(403);
      }

      $admin = User::findOrFail($impersonatorId);

      // Perform logging
      Log::info('User ' . $admin->name . ' has stopped impersonating user ' . auth()->user()->name);

      // Login as the original user
      Auth::guard('web')->login($admin);
      session()->forget('impersonator_id');

      return response()->json(['message' => __('Impersonation stopped.')]);
   }
}
