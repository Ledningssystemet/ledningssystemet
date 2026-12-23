<?php
if (Request::isMethod('post')) {
   if (request()->input('send_test_message', 0)) {
      auth()->user()->sendStatusEmail(auth()->user()->getStatusEmailContent());
      abort(200);
   }

   auth()->user()->setUserCommunicationPreferences(array_combine(
      \Ledningssystemet\Ledningssystemet\Models\User::STATUS_EMAIL_DAYS,
      array_map(fn ($day) => 1 == request()->input($day, 0), \Ledningssystemet\Ledningssystemet\Models\User::STATUS_EMAIL_DAYS)
   ));
}

$user = auth()->user();
$props = [
   'userId' => $user->id,
   'csrfToken' => csrf_token(),
   'crudUrl' => url('/api/v1/crud'),
   'mfaEnabled' => (bool) config('ledningssystemet.mfa_enabled'),
   'days' => $user->status_email_days,
   'scopes' => collect(\Ledningssystemet\Ledningssystemet\Models\UserNotificationChannel::availableScopes())
      ->map(fn ($item) => ['value' => $item['key'], 'label' => $item['text']])->all(),
   'events' => collect(\Ledningssystemet\Ledningssystemet\Models\UserNotificationChannel::availableEvents())
      ->map(fn ($item) => ['value' => $item['key'], 'label' => $item['text']])->all(),
];
?>
@extends('layouts.master')

@section('container')
   <user-preferences data-props="{{ json_encode($props, JSON_THROW_ON_ERROR) }}"></user-preferences>
@endsection
