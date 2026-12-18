import type { ReactNode } from 'react';

export type TodoListTone = 'info' | 'warning' | 'danger';

export type TodoListItem = {
    id: string;
    title: string;
    subName?: string | null;
    subUrl?: string | null;
    description?: string | null;
    href?: string | null;
    category?: { id: string; label: string; tone?: 'project' | 'activity' | 'control' };
    dueDate?: string | null;
    count?: number;
    tone?: TodoListTone;
};

export type TodoListProps = {
    items: TodoListItem[];
    title: string;
    eyebrow?: string;
    emptyMessage?: string;
    /** Local calendar date (YYYY-MM-DD), useful for deterministic rendering. */
    today?: string;
    locale?: string;
    showFilters?: boolean;
    className?: string;
    action?: ReactNode;
};
