<?php

namespace Ledningssystemet\Ledningssystemet\Support;

use DOMDocument;
use DOMXPath;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Ledningssystemet\Ledningssystemet\Models\ProcessActivity;

final class ProcessChartIdentifiers
{
    public static function forProcess(string $xml, array $submitted, array $previous, int $processId): string
    {
        $activityIds = ProcessActivity::where('process_id', $processId)->pluck('bpmnId', 'id')->all();
        $candidates = [];
        foreach ($previous['objects'] ?? [] as $object) {
            if ($object['type'] === 'ProcessActivity') {
                $candidates[] = $object['bpmnId'];
            }
        }
        $unavailable = $candidates === [] ? [] : ProcessActivity::where('process_id', '<>', $processId)
            ->whereIn('bpmnId', $candidates)->pluck('bpmnId')->all();

        return self::assign($xml, $submitted, $previous, $activityIds, $unavailable);
    }

    /**
     * Previous chart entries carry server-side bpmnId metadata, never client IDs.
     * Activity IDs are database IDs belonging to the process being edited.
     */
    public static function assign(string $xml, array $submitted, array $previous = [], array $activityIds = [], array $unavailableActivityIds = []): string
    {
        $ids = [];
        $used = [];
        foreach (['objects', 'graphics'] as $section) {
            foreach ($submitted[$section] ?? [] as $chartId => $entry) {
                $localId = 'Chart_'.$chartId;
                if (isset($ids[$localId])) {
                    continue;
                }
                $old = $previous[$section][$chartId] ?? null;
                $id = is_array($old) && ($old['type'] ?? null) === ($entry['type'] ?? null)
                    ? ($old['bpmnId'] ?? null) : null;
                if ($section === 'objects' && ($entry['type'] ?? null) === 'ProcessActivity' && isset($entry['id'])) {
                    $id = $activityIds[$entry['id']] ?? null;
                    if ($id === null) {
                        throw new InvalidArgumentException('Activity database ID does not belong to this process: '.$entry['id']);
                    }
                }
                if ($section === 'objects' && ($entry['type'] ?? null) === 'ProcessActivity'
                    && in_array($id, $unavailableActivityIds, true)) {
                    $id = null;
                }
                if ($id === null) {
                    $id = 'Element_'.Str::uuid();
                }
                if (isset($used[$id])) {
                    throw new InvalidArgumentException('Multiple chart entries reference the same BPMN element: '.$id);
                }
                $ids[$localId] = $id;
                $used[$id] = true;
            }
        }

        $document = new DOMDocument;
        $previousErrors = libxml_use_internal_errors(true);
        try {
            if (! $document->loadXML($xml, LIBXML_NONET) || $document->doctype !== null) {
                throw new InvalidArgumentException('Invalid BPMN XML. DTDs are not supported.');
            }
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previousErrors);
        }
        $xpath = new DOMXPath($document);
        foreach ($xpath->query('//@id') as $attribute) {
            $oldId = $attribute->value;
            if (! isset($ids[$oldId])) {
                $ids[$oldId] = 'Element_'.Str::uuid();
            }
        }
        foreach ($xpath->query('//@*') as $attribute) {
            if (in_array($attribute->localName, ['id', 'sourceRef', 'targetRef', 'dataObjectRef', 'bpmnElement'], true)
                && isset($ids[$attribute->value])) {
                $attribute->value = $ids[$attribute->value];
            }
        }
        $xpath->registerNamespace('b', 'http://www.omg.org/spec/BPMN/20100524/MODEL');
        foreach ($xpath->query('//b:incoming | //b:outgoing | //b:sourceRef | //b:targetRef') as $reference) {
            $id = trim($reference->textContent);
            if (isset($ids[$id])) {
                $reference->textContent = $ids[$id];
            }
        }

        return $document->saveXML();
    }
}
