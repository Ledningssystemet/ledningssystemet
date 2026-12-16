<?php

namespace Ledningssystemet\Ledningssystemet\Support;

use DOMDocument;
use DOMElement;
use DOMNode;
use DOMText;
use Illuminate\Validation\ValidationException;
use JsonException;

class DocumentVersionContent
{
    public static function render(string $contents): string
    {
        try {
            $document = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            self::invalid();
        }

        if (! is_array($document) || ! isset($document['blocks']) || ! is_array($document['blocks']) || ! array_is_list($document['blocks'])) {
            self::invalid();
        }

        return implode('', array_map(self::renderBlock(...), $document['blocks']));
    }

    private static function renderBlock(mixed $block): string
    {
        if (! is_array($block) || ! is_string($block['type'] ?? null) || ! is_array($block['data'] ?? null)) {
            self::invalid();
        }

        $data = $block['data'];

        return match ($block['type']) {
            'paragraph' => '<p>'.self::renderInline($data['text'] ?? '').'</p>',
            'header' => self::renderHeader($data),
            'list' => self::renderList($data),
            default => '',
        };
    }

    private static function renderHeader(array $data): string
    {
        $level = filter_var($data['level'] ?? null, FILTER_VALIDATE_INT);
        if ($level === false || $level < 1 || $level > 6) {
            self::invalid();
        }

        return '<h'.$level.'>'.self::renderInline($data['text'] ?? '').'</h'.$level.'>';
    }

    private static function renderList(array $data): string
    {
        $style = $data['style'] ?? null;
        $items = $data['items'] ?? null;
        if (! is_array($items) || ! array_is_list($items)) {
            self::invalid();
        }

        if ($style === 'checklist') {
            $content = '';
            foreach ($items as $item) {
                if (! is_array($item) || ! is_array($item['meta'] ?? [])) {
                    self::invalid();
                }
                $checked = filter_var($item['meta']['checked'] ?? false, FILTER_VALIDATE_BOOLEAN);
                $content .= '<li><span class="checkbox">'.($checked ? '&#10003;' : '').'</span><span>'.self::renderInline($item['content'] ?? '').'</span></li>';
            }

            return '<ul class="checklist">'.$content.'</ul>';
        }

        if (! in_array($style, ['ordered', 'unordered'], true)) {
            return '';
        }

        $tag = $style === 'ordered' ? 'ol' : 'ul';

        return '<'.$tag.'>'.self::renderListItems($items, $tag).'</'.$tag.'>';
    }

    private static function renderListItems(array $items, string $tag): string
    {
        $content = '';
        foreach ($items as $item) {
            if (! is_array($item) || ! is_array($item['items'] ?? [])) {
                self::invalid();
            }
            $content .= '<li>'.self::renderInline($item['content'] ?? '');
            if (($item['items'] ?? []) !== []) {
                $content .= '<'.$tag.'>'.self::renderListItems($item['items'], $tag).'</'.$tag.'>';
            }
            $content .= '</li>';
        }

        return $content;
    }

    private static function renderInline(mixed $html): string
    {
        if (! is_string($html)) {
            self::invalid();
        }

        $document = new DOMDocument('1.0', 'UTF-8');
        $previousErrorMode = libxml_use_internal_errors(true);
        try {
            $loaded = $document->loadHTML(
                '<?xml encoding="UTF-8"><div id="document-content">'.$html.'</div>',
                LIBXML_HTML_NODEFDTD | LIBXML_NONET
            );
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previousErrorMode);
        }
        $container = $loaded ? $document->getElementsByTagName('div')->item(0) : null;
        if (! $container) {
            self::invalid();
        }

        $content = '';
        foreach ($container->childNodes as $child) {
            $content .= self::renderInlineNode($child);
        }

        return $content;
    }

    private static function renderInlineNode(DOMNode $node): string
    {
        if ($node instanceof DOMText) {
            return e($node->nodeValue ?? '');
        }
        if (! $node instanceof DOMElement) {
            return '';
        }

        $tag = strtolower($node->tagName);
        if (in_array($tag, ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template'], true)) {
            return '';
        }

        $content = '';
        foreach ($node->childNodes as $child) {
            $content .= self::renderInlineNode($child);
        }

        if ($tag === 'br') {
            return '<br>';
        }
        if ($tag === 'a') {
            $href = trim($node->getAttribute('href'));
            if (preg_match('/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i', $href) || ($href !== '' && ! preg_match('/^[a-z][a-z0-9+.-]*:/i', $href))) {
                return '<a href="'.e($href).'">'.$content.'</a>';
            }

            return $content;
        }

        $allowedTags = ['b', 'strong', 'i', 'em', 'u', 'mark', 'code', 'del', 's', 'strike', 'sub', 'sup'];
        if (in_array($tag, $allowedTags, true)) {
            return '<'.$tag.'>'.$content.'</'.$tag.'>';
        }

        return $content;
    }

    private static function invalid(): never
    {
        throw ValidationException::withMessages(['contents' => __('The saved document content is invalid.')]);
    }
}
