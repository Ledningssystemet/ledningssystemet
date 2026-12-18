import React, { useId, useState } from 'react';
import { ListChecks } from 'lucide-react';
import { t } from '../../lib/i18n';
import { localDateKey } from './dates';
import { TodoListFilters } from './TodoListFilters';
import { TodoListRow } from './TodoListRow';
import type { TodoListProps } from './types';
import './todo-list.css';

export type { TodoListItem, TodoListProps, TodoListTone } from './types';

export function TodoList({
    items, title, eyebrow, emptyMessage = t('No tasks to show.'), today = localDateKey(),
    locale, showFilters = true, className = '', action,
}: TodoListProps) {
    const titleId = useId();
    const [selected, setSelected] = useState<string | null>(null);
    const category = showFilters && items.some(item => item.category?.id === selected) ? selected : null;
    const sorted = [...items].sort((left, right) => {
        const leftDate = left.dueDate?.slice(0, 10);
        const rightDate = right.dueDate?.slice(0, 10);
        const leftValid = /^\d{4}-\d{2}-\d{2}$/.test(leftDate ?? '');
        const rightValid = /^\d{4}-\d{2}-\d{2}$/.test(rightDate ?? '');
        if (leftValid !== rightValid) return leftValid ? -1 : 1;
        if (!leftValid) return 0;
        return (leftDate ?? '').localeCompare(rightDate ?? '');
    });
    const visible = category === null ? sorted : sorted.filter(item => item.category?.id === category);

    return <section className={`ls-todo-list ${className}`} aria-labelledby={titleId}>
        <header className="ls-todo-list-header">
            <div>{eyebrow && <p className="ls-todo-list-eyebrow">{eyebrow}</p>}<h2 id={titleId}>{title}</h2></div>
            <div className="ls-todo-list-tools">
                {showFilters && items.some(item => item.category) && <TodoListFilters items={items} selected={category} onSelect={setSelected} />}
                {action}
            </div>
        </header>
        {visible.length
            ? <ul className="ls-todo-list-items" tabIndex={0} aria-labelledby={titleId}>{visible.map(item => <TodoListRow key={item.id} item={item} today={today} locale={locale} />)}</ul>
            : <div className="ls-todo-list-empty"><ListChecks size={26} aria-hidden="true" /><p>{emptyMessage}</p></div>}
    </section>;
}

export default TodoList;
