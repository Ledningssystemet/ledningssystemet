<!doctype html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: "DejaVu Sans", sans-serif; font-size: 11pt; line-height: 1.5; color: #172033; }
        h1 { font-size: 20pt; margin-bottom: 4pt; }
        h2 { font-size: 15pt; margin: 0 0 14pt; }
        h3 { font-size: 13pt; margin: 18pt 0 6pt; border-bottom: 1px solid #9ca3af; padding-bottom: 4pt; }
        .metadata { color: #4b5563; margin-bottom: 18pt; }
        .agenda-section h3 { page-break-after: avoid; }
        .agenda-content p { margin: 0 0 8pt; }
        .agenda-content ul, .agenda-content ol { margin: 4pt 0 8pt; padding-left: 20pt; }
        .agenda-content blockquote { border-left: 2px solid #9ca3af; margin-left: 0; padding-left: 10pt; color: #4b5563; }
        .agenda-content pre { white-space: pre-wrap; }
        .activities { margin-top: 8pt; color: #4b5563; }
    </style>
</head>
<body>
    <h1>{{ __('Meeting protocol') }}</h1>
    <h2>{{ $meeting->name }}</h2>
    <div class="metadata">
        <div>{{ __('Project') }}: {{ $project->name }}</div>
        <div>{{ __('Date') }}: {{ $meeting->date }}</div>
        @if ($meeting->location)
            <div>{{ __('Location') }}: {{ $meeting->location }}</div>
        @endif
        <div>{{ __('Status') }}: {{ __($meeting->completed_at ? 'Finished' : 'Planned') }}</div>
    </div>
    @foreach ($meeting->agenda as $section)
        <section class="agenda-section">
            <h3>{{ $section['title'] }}</h3>
            @if (!empty($section['description']))
                <p>{{ $section['description'] }}</p>
            @endif
            <div class="agenda-content">{!! $agendaHtml[$section['id']] !!}</div>
            @php($sectionActivities = collect($section['activity_ids'])->map(fn ($id) => $activities->get($id))->filter())
            @if ($sectionActivities->isNotEmpty())
                <ul class="activities">
                    @foreach ($sectionActivities as $activity)
                        <li>{{ $activity->name }} — {{ __($activity->completed_at ? 'Finished' : 'Planned') }}</li>
                    @endforeach
                </ul>
            @endif
        </section>
    @endforeach
</body>
</html>
