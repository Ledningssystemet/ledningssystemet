import React from 'react';
import { ArrowUpRight, CircleAlert } from 'lucide-react';
import { t } from '../../lib/i18n';
import { dueDayDifference, dueLabel } from './dates';
import type { TodoListItem } from './types';

export function TodoListRow({ item, today, locale }: { item: TodoListItem; today: string; locale?: string }) {
    const days = dueDayDifference(item.dueDate, today);
    const tone = days === null ? item.tone ?? 'info' : days < 0 ? 'danger' : days <= 7 ? 'warning' : 'info';
    const openLabel = t('Open :title').replace(':title', item.title);
    return <li className={`ls-todo-list-row${item.category?.tone ? ` ls-todo-list-row-${item.category.tone}` : ''}`}>
        {item.href
            ? <a className="ls-todo-list-open" href={item.href} aria-label={openLabel} title={openLabel}>
                <ArrowUpRight size={19} aria-hidden="true" />
            </a>
            : <span className="ls-todo-list-no-link" title={t('No direct link available')}>
                <CircleAlert size={19} aria-hidden="true" /><span className="ls-todo-list-sr-only">{t('No direct link available')}</span>
            </span>}
        <div className="ls-todo-list-text">
            <div className="ls-todo-list-title">
                {item.href ? <a href={item.href}>{item.title}</a> : item.title}
                {item.subName && (item.subUrl
                    ? <a className="ls-todo-list-sub-badge" href={item.subUrl}>{item.subName}</a>
                    : <span className="ls-todo-list-sub-badge">{item.subName}</span>)}
            </div>
            {(item.description || item.category) && <div className="ls-todo-list-description">
                {item.category && <span className={`ls-todo-list-category ls-todo-list-category-${item.category.tone ?? 'info'}`}>{item.category.label}</span>}
                {item.description || null}
            </div>}
        </div>
        <div className="ls-todo-list-meta">
            {item.count !== undefined && item.count > 1 && <span className="ls-todo-list-count">
                {t(':count items').replace(':count', item.count.toLocaleString(locale))}
            </span>}
            {days !== null
                ? <time className={`ls-todo-list-badge ls-todo-list-badge-${tone}`} dateTime={item.dueDate?.slice(0, 10)} title={item.dueDate?.slice(0, 10)}>{dueLabel(days)}</time>
                : item.dueDate
                    ? <span className="ls-todo-list-badge ls-todo-list-badge-info">{item.dueDate}</span>
                    : item.tone && item.tone !== 'info' && <span className={`ls-todo-list-badge ls-todo-list-badge-${tone}`}>{t('Requires attention')}</span>}
        </div>
    </li>;
}
