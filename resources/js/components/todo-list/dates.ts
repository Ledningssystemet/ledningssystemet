import { t } from '../../lib/i18n';

const dayMilliseconds = 86_400_000;

export function localDateKey(date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function calendarDay(value: string): number | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*| .*)?$/.exec(value);
    if (!match) return null;
    const [, year, month, day] = match.map(Number);
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    date.setUTCHours(0, 0, 0, 0);
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
        ? date.getTime() / dayMilliseconds : null;
}

export function dueDayDifference(dueDate: string | null | undefined, today = localDateKey()): number | null {
    if (!dueDate) return null;
    const due = calendarDay(dueDate);
    const current = calendarDay(today);
    return due === null || current === null ? null : due - current;
}

export function dueLabel(days: number): string {
    if (days === -1) return t('1 day overdue');
    if (days < 0) return t(':days days overdue').replace(':days', String(-days));
    if (days === 0) return t('Due today');
    if (days === 1) return t('Due tomorrow');
    return t('Due in :days days').replace(':days', String(days));
}
