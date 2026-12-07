<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="x-apple-disable-message-reformatting">
    <title>{{ $title }}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8f9fa; color: #000000; font-family: Arial, Helvetica, sans-serif; font-size: 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f8f9fa" style="width: 100%; border-collapse: collapse;">
        <tr>
            <td align="center" style="padding: 24px 12px;">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#eeeeee" style="width: 100%; max-width: 600px; border: 1px solid #888888; border-collapse: collapse;">
                    <tr>
                        <td align="center" bgcolor="#555555" style="padding: 14px 16px; border-bottom: 1px solid #888888; color: #ffffff; font-size: 16px; font-weight: bold;">
                            {{ $title }}
                        </td>
                    </tr>
@if(null != $sender)
                    <tr>
                        <td align="center" style="padding: 16px 16px 0; color: #000000;">
                            <strong>{{ __("From") }}:</strong> {{ $sender->name }}
                        </td>
                    </tr>
@endif
                    <tr>
                        <td align="center" style="padding: 16px; color: #000000; line-height: 1.5;">
                            {{ $messagecontent }}
@if(null != $url)
                            <br><br>
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="border-collapse: collapse;">
                                <tr>
                                    <td align="center" bgcolor="#288c98" style="border: 1px solid #288c98; padding: 10px 20px;">
                                        <a href="{{ $url }}" style="color: #ffffff; font-size: 16px; font-weight: bold; text-decoration: none;">{{ __("Go there!") }}</a>
                                    </td>
                                </tr>
                            </table>
@endif
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
