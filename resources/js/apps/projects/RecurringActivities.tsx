import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { collection, create, errorMessage, nameOf, remove, runTableOperation, t, update, type Configuration, type Project, type RecurringActivity, type Run } from './api';
import { Btn, Card } from '../../components/ui';
import { ProjectTable } from './ProjectTable';
import type { Item } from '../../components/table/helpers/types';

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function RecurringActivities({ project, config, run }: { project: Project; config: Configuration; run: Run }) {
    const [items, setItems] = useState<RecurringActivity[]>([]);
    const [revision, setRevision] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        const controller = new AbortController();
        setError(null);
        setLoading(true);
        collection<RecurringActivity>('RecurringProjectActivity', { 'filter[project_id]': project.id, sort: 'name' }, controller.signal)
            .then(rows => { if (!controller.signal.aborted) setItems(rows); })
            .catch(error => { if (!axios.isCancel(error)) setError(errorMessage(error)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [project.id, revision]);
    const editable = !project.archived_at && project.access.write;
    const mutate: Run = async operation => {
        const saved = await run(operation);
        if (saved) setRevision(value => value + 1);
        return saved;
    };
    const save = async (item: Item, previous?: RecurringActivity) => {
        const payload = {
            project_id: project.id,
            name: item.name.trim(),
            description: item.description ?? '',
            responsible_user_id: Number(item.responsible_user_id) || null,
            estimated_cost: item.estimated_cost === '' || item.estimated_cost == null ? null : Number(item.estimated_cost),
            estimated_hours: item.estimated_hours === '' || item.estimated_hours == null ? null : Number(item.estimated_hours),
            frequency: item.frequency,
            weekday: item.frequency === 'weekly' ? Number(item.weekday) : null,
            months: item.frequency === 'yearly' ? [Number(item.year_month)] : item.months.map(Number),
            day_of_month: ['monthly', 'yearly'].includes(item.frequency) ? Number(item.day_of_month) || null : null,
        };
        await runTableOperation(mutate, () => previous ? update('RecurringProjectActivity', previous.id, payload) : create('RecurringProjectActivity', payload), 'Could not save.');
    };
    const monthOptions = monthNames.map((month, index) => ({ value: String(index + 1), label: t(month) }));
    return <Card className="mt-3">
        {error && <div className="alert alert-danger" role="alert">{error} <Btn variant="outline" onClick={() => setRevision(value => value + 1)}>{t('Retry')}</Btn></div>}
        {loading ? <p role="status">{t('Loading data…')}</p> : !error && <ProjectTable title={t('Recurring project activities')} rows={items} searchKeys={['name', 'description']} crud={{
            defaults: {
                name: '', description: '', responsible_user_id: String(config.currentUserId), estimated_cost: '', estimated_hours: '',
                frequency: 'monthly', weekday: '1', months: monthOptions.map(option => option.value), year_month: '1', day_of_month: '0',
            },
            permissions: {
                create: editable && !!config.canCreateAction,
                update: item => editable && item.access.update,
                delete: item => editable && item.access.delete,
            },
            onCreated: item => save(item),
            onUpdated: (item, previous) => save(item, previous),
            onDeleted: async item => {
                await runTableOperation(mutate, () => remove('RecurringProjectActivity', item.id), 'Could not delete.');
            },
            deleteDescription: () => t('Delete this recurrence? Existing activities will be kept.'),
            formState: draft => ({
                hidden: [
                    ...(draft.frequency === 'weekly' ? [] : ['weekday']),
                    ...(draft.frequency === 'monthly' ? [] : ['months']),
                    ...(draft.frequency === 'yearly' ? [] : ['year_month']),
                    ...(['monthly', 'yearly'].includes(draft.frequency) ? [] : ['day_of_month']),
                ],
            }),
        }} columns={[
            { key: 'name', label: t('Name'), value: item => item.name, sortable: true, form: 'both', required: true, maxLength: 255, pattern: '.*\\S.*' },
            { key: 'description', label: t('Description'), value: item => item.description, form: 'both', type: 'textarea' },
            { key: 'responsible_user_id', label: t('Responsible'), value: item => String(item.responsible_user_id ?? 0), sortable: true, form: 'both', type: 'select', options: [{ value: '0', label: t('None') }, ...config.users.map(user => ({ value: String(user.id), label: user.name }))], render: item => nameOf(config.users, item.responsible_user_id) },
            { key: 'estimated_cost', label: t('Estimated cost'), value: item => item.estimated_cost ?? '', tableHidden: true, listHidden: true, form: 'both', type: 'number', min: 0, max: 99999999.99, step: 0.01 },
            { key: 'estimated_hours', label: t('Estimated hours'), value: item => item.estimated_hours ?? '', tableHidden: true, listHidden: true, form: 'both', type: 'number', min: 0, max: 4294967295, step: 1 },
            { key: 'frequency', label: t('Recurrence'), value: item => item.frequency, form: 'both', required: true, type: 'select',
                options: ['daily', 'weekly', 'monthly', 'yearly'].map((value, index) => ({ value, label: t(['Daily', 'Weekly', 'Monthly', 'Yearly'][index]) })),
                help: t('One unfinished activity at a time. Missed occurrences are skipped. Start and due dates are the scheduled day.'),
                render: item => <>{t(item.frequency === 'daily' ? 'Daily' : item.frequency === 'weekly' ? 'Weekly' : item.frequency === 'yearly' ? 'Yearly' : 'Monthly')}
                    {item.frequency === 'weekly' && item.weekday && `: ${t(weekdays[item.weekday - 1])}`}
                    {(item.frequency === 'monthly' || item.frequency === 'yearly') && <>
                        <div>{item.months.map(month => t(monthNames[month - 1])).join(', ')}</div>
                        {item.day_of_month ?? t('Last day of the month')}
                    </>}
                </> },
            { key: 'weekday', label: t('Weekday'), value: item => String(item.weekday ?? 1), form: 'both', required: true, type: 'select', options: weekdays.map((day, index) => ({ value: String(index + 1), label: t(day) })), tableHidden: true, listHidden: true },
            { key: 'months', label: t('Months'), value: item => item.months.map(String), form: 'both', required: true, type: 'select', multiple: true, options: monthOptions, tableHidden: true, listHidden: true },
            { key: 'year_month', label: t('Month'), value: item => String(item.months[0] ?? 1), form: 'both', required: true, type: 'select', options: monthOptions, tableHidden: true, listHidden: true },
            { key: 'day_of_month', label: t('Day of month'), value: item => String(item.day_of_month ?? 0), form: 'both', type: 'select', options: [{ value: '0', label: t('Last day of the month') }, ...Array.from({ length: 31 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))], help: t('Shorter months use the last day of the month'), tableHidden: true, listHidden: true },
        ]} />}
    </Card>;
}
