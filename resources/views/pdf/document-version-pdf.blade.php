<!doctype html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <style>
        @page { margin: 20mm 20mm 25mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 10pt; color: #172033; }
        footer { position: fixed; bottom: -15mm; left: 0; right: 0; border-top: 1px solid #888; padding-top: 5mm; color: #888; text-align: center; font-size: 8pt; font-style: italic; }
        table.metadata { width: 100%; border-collapse: collapse; margin-bottom: 10mm; color: #666; }
        table.metadata td { width: 33.33%; vertical-align: top; }
        table.metadata p { margin: 1em 0; }
        h1 { font-size: 2em; }
        h2 { font-size: 1.5em; }
        h3 { font-size: 1.17em; }
        h4 { font-size: 1em; }
        h5 { font-size: .83em; }
        h6 { font-size: .75em; }
        blockquote { margin-left: 40px; margin-right: 40px; }
        pre, code { font-family: monospace; }
        pre { white-space: pre-wrap; }
        .checklist { list-style: none; padding-left: 0; margin-left: 5mm; }
        .checklist li { margin-bottom: 5px; }
        .checkbox { display: inline-block; width: 1em; height: 1em; margin-right: 5px; border: 1px solid #888; border-radius: 2px; text-align: center; line-height: 1em; }
    </style>
</head>
<body>
    <footer>{{ __('Printed document is not guaranteed to be valid. Always refer to the digital version for the latest information.') }}</footer>
    <table class="metadata">
        <tr>
            <td>
                <strong>{{ __('Version:') }}</strong>
                <p>{{ $version->major_version }}.{{ $version->minor_version }}@if ($draft) ({{ __('Draft') }})@endif</p>
            </td>
            <td>
                <strong>{{ __('Author:') }}</strong>
                <p>{{ $document->int_responsible_user?->name ?? '' }}</p>
            </td>
            <td>
                <strong>{{ __('Approved by:') }}</strong>
                <p>{{ $draft ? __('- Not approved -') : ($version->int_approver?->name ?? '') }}</p>
            </td>
        </tr>
    </table>
    <main class="document-content">{!! $contentHtml !!}</main>
</body>
</html>
