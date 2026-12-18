import React from 'react';
import { ListChecks } from 'lucide-react';
import { t } from '../../lib/i18n';
import type { TodoListItem } from './types';

export function TodoListFilters({ items, selected, onSelect }: {
    items: TodoListItem[]; selected: string | null; onSelect: (id: string | null) => void;
}) {
    const categories = new Map<string, { label: string; count: number; tone?: 'project' | 'activity' | 'control' }>();
    let total = 0;
    for (const item of items) {
        const count = item.count ?? 1;
        total += count;
        if (!item.category) continue;
        const category = categories.get(item.category.id);
        categories.set(item.category.id, {
            label: item.category.label,
            count: (category?.count ?? 0) + count,
            tone: item.category.tone,
        });
    }

    return <div className="ls-todo-list-filters" role="group" aria-label={t('Filter tasks')}>
        <button type="button" aria-pressed={selected === null} onClick={() => onSelect(null)}>
            <ListChecks size={16} aria-hidden="true" />{t('All')}<span>{total}</span>
        </button>
        {[...categories].map(([id, category]) => <button key={id} type="button"
            className={category.tone ? `ls-todo-list-filter-${category.tone}` : undefined}
            aria-pressed={selected === id} onClick={() => onSelect(id)}>
            {category.label}<span>{category.count}</span>
        </button>)}
    </div>;
}
