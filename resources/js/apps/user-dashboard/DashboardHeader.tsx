import React from 'react';
import { RiskMatrix } from '../../components/ui';
import { dueDayDifference, localDateKey } from '../../components/todo-list/dates';
import { t } from '../../lib/i18n';
import type { Dashboard } from './types';

export function DashboardHeader({ data, userName, todosReady, risksReady, now }: {
    data: Dashboard; userName?: string; todosReady: boolean; risksReady: boolean; now: Date;
}) {
    const locale = document.documentElement.lang || undefined;
    const today = localDateKey(now);
    const overdue = data.todos.filter(item => {
        const days = dueDayDifference(item.due, today);
        return days !== null && days < 0;
    }).reduce((sum, item) => sum + item.count, 0);
    const upcoming = data.todos.filter(item => {
        const days = dueDayDifference(item.due, today);
        return days !== null && days >= 0 && days <= 7;
    }).reduce((sum, item) => sum + item.count, 0);
    const reminders = data.todos.filter(item => !item.due).reduce((sum, item) => sum + item.count, 0);
    const hour = now.getHours();
    const greeting = t(hour < 10 ? 'Good morning' : hour < 18 ? 'Hello' : 'Good evening');
    const cards = [
        { label: t('Overdue tasks'), value: todosReady ? overdue.toLocaleString(locale) : '—', help: t('Prioritize these'), tone: 'overdue' },
        { label: t('Due within 7 days'), value: todosReady ? upcoming.toLocaleString(locale) : '—', help: t('Plan ahead'), tone: 'upcoming' },
        { label: t('Other reminders'), value: todosReady ? reminders.toLocaleString(locale) : '—', help: t('Continuous improvement'), tone: 'reminders' },
    ];

    return <header className="dashboard-header">
        <p className="dashboard-date"><time dateTime={today}>{new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}</time></p>
        <h1>{greeting}{userName ? `, ${userName}` : ''}</h1>
        <p className="dashboard-intro" aria-live="polite">
            {todosReady ? <>
                {t('Your tasks at a glance:')} <strong>{t(':count overdue').replace(':count', String(overdue))}</strong>
                {' · '}{t(':count due within 7 days').replace(':count', String(upcoming))}
            </> : t('Your personal overview of tasks, objectives and processes.')}
        </p>
        <dl className="dashboard-summary">
            {cards.map(card => <div key={card.tone} className={`dashboard-summary-card dashboard-summary-${card.tone}`}>
                <dt>{card.label}</dt>
                <dd className="dashboard-summary-value">{card.value}</dd>
                <dd className="dashboard-summary-help">{card.help}</dd>
            </div>)}
            <div className="dashboard-summary-risk-matrix">
                <dd className="dashboard-summary-risk-matrix-content">
                    {risksReady && data.riskMatrix
                        ? <RiskMatrix {...data.riskMatrix} showAxisLabels={false} />
                        : '—'}
                </dd>
            </div>
        </dl>
    </header>;
}
