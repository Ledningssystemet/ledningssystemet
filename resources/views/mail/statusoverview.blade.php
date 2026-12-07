<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="x-apple-disable-message-reformatting">
    <title>{{ config('ledningssystemet.application_name') }} {{ __("status overview for") }} {{ $user->name }}</title>
    <!--[if mso]><style>table{border-collapse:collapse;}td,a,p,h1{font-family:Arial,sans-serif !important;}</style><![endif]-->
    <style>
        body { margin: 0; padding: 0; }
        table { border-spacing: 0; }
        @media only screen and (max-width: 600px) {
            .email-container { width: 100% !important; }
            .body-pad { padding-left: 24px !important; padding-right: 24px !important; }
            .outer-pad { padding: 0 !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f4f3; font-family: Arial, Helvetica, sans-serif;">
    @php($statusColors = [
        'info' => ['background' => '#edf2f0', 'text' => '#60756c'],
        'success' => ['background' => '#e8f3ec', 'text' => '#205644'],
        'warning' => ['background' => '#fff6db', 'text' => '#8a691b'],
        'danger' => ['background' => '#fff0e9', 'text' => '#b94a24'],
    ])
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1f4f3">
        <tr>
            <td class="outer-pad" align="center" style="padding: 0 0 24px;">
                <!--[if mso]><table role="presentation" width="640" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
                <table role="presentation" class="email-container" width="640" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width: 100%; max-width: 640px;">
                    <tr>
                        <td class="body-pad" bgcolor="#205644" style="padding: 30px 40px; color: #ffffff; font-size: 19px; line-height: 24px; font-weight: bold;">
                            {{ config('ledningssystemet.application_name') }}
                        </td>
                    </tr>
                    <tr>
                        <td class="body-pad" style="padding: 34px 40px 0;">
                            <h1 style="margin: 0 0 22px; font-size: 30px; line-height: 38px; font-weight: bold; color: #263c35;">{{ config('ledningssystemet.application_name') }} {{ __("status overview for") }} {{ $user->name }}</h1>
                            <p style="margin: 0 0 8px; font-size: 15px; line-height: 24px; color: #263c35;">{{ __("Hi") }}!</p>
                            <p style="margin: 0 0 4px; font-size: 14px; line-height: 23px; color: #75817b;">
                                {{ __("As a contributing employee of") }}
                                <a href="{{ config('ledningssystemet.application_url') }}" style="color: #205644; text-decoration: underline;">{{ config('ledningssystemet.application_name') }}</a>
                                {{ __("for") }} {{ config('ledningssystemet.company_name') }}
                                {{ __("you receive a status overview according to your own preferences (configurable in the system)") }}.
                            </p>
                        </td>
                    </tr>
@foreach($sections as $header => $issues)
                    <tr>
                        <td class="body-pad" style="padding: 24px 40px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td colspan="2" style="padding: 0 0 12px; font-size: 17px; line-height: 24px; font-weight: bold; color: #263c35;">{{ __($header) }}</td>
                                </tr>
@foreach($issues as $issue)
@php($color = $statusColors[$issue['level']] ?? $statusColors['info'])
                                <tr>
                                    <td width="52" valign="middle" style="width: 52px; padding: 10px 0; border-top: 1px solid #e6ece8;">
                                        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                            <tr>
                                                <td width="40" height="30" align="center" valign="middle" bgcolor="{{ $color['background'] }}" style="height: 30px; vertical-align: middle; font-size: 14px; font-weight: bold; line-height: 16px; mso-line-height-rule: exactly; color: {{ $color['text'] }}; border-radius: 4px;">{{ $issue['count'] }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                    <td valign="middle" style="padding: 10px 0; border-top: 1px solid #e6ece8; font-size: 14px; line-height: 21px; color: #263c35;">
@if($issue['url'])
                                        <a href="{{ $issue['url'] }}" style="color: #205644; text-decoration: underline;">{{ $issue['text'] }}</a>
@else
                                        {{ $issue['text'] }}
@endif
                                    </td>
                                </tr>
@endforeach
                            </table>
                        </td>
                    </tr>
@endforeach
@if(0 < count($dueItems))
                    <tr>
                        <td class="body-pad" style="padding: 24px 40px 0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td colspan="2" style="padding: 0 0 12px; font-size: 17px; line-height: 24px; font-weight: bold; color: #263c35;">{{ __('Overdue or near due activities and control actions') }}</td>
                                </tr>
@foreach($dueItems as $item)
@php($color = $statusColors[$item['level']] ?? $statusColors['info'])
                                <tr>
                                    <td width="52" valign="middle" style="width: 52px; padding: 10px 0; border-top: 1px solid #e6ece8;">
                                        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                            <tr>
                                                <td width="40" height="30" align="center" valign="middle" bgcolor="{{ $color['background'] }}" style="height: 30px; vertical-align: middle; font-size: 14px; font-weight: bold; line-height: 16px; mso-line-height-rule: exactly; color: {{ $color['text'] }}; border-radius: 4px;">&nbsp;</td>
                                            </tr>
                                        </table>
                                    </td>
                                    <td valign="middle" style="padding: 10px 0; border-top: 1px solid #e6ece8; font-size: 14px; line-height: 21px; color: #263c35;">{{ $item['text'] }}</td>
                                </tr>
@endforeach
                            </table>
                        </td>
                    </tr>
@endif
                    <tr>
                        <td class="body-pad" style="padding: 28px 40px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0">
                                <tr><td style="border-top: 1px solid #e6ece8; font-size: 1px; line-height: 1px;">&nbsp;</td></tr>
                            </table>
                        </td>
                    </tr>
                </table>
                <!--[if mso]></td></tr></table><![endif]-->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr><td align="center" style="padding: 24px 20px 4px; color: #75817b; font-size: 12px; line-height: 20px;">{{ config('ledningssystemet.application_name') }}</td></tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
