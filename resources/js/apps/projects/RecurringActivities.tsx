import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { collection, create, errorMessage, nameOf, remove, runTableOperation, t, update, type Configuration, type Project, type RecurringActivity, type Run } from './api';
import { Btn, Card } from '../../components/ui';
import { TableModule } from '../../components/table/TableModule';
import type { Item, ModuleConfig, ModuleController } from '../../components/table/helpers/types';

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
    const editable = !project.archived_at && project.access.update;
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
    const tableController = useRef<ModuleController | null>(null);
    const data = useMemo<Item[]>(() => items.map(item => ({
        name: item.name,
        description: item.description ?? '',
        responsible_user_id: String(item.responsible_user_id ?? 0),
        estimated_cost: item.estimated_cost ?? '',
        estimated_hours: item.estimated_hours ?? '',
        frequency: item.frequency,
        weekday: String(item.weekday ?? 1),
        months: item.months.map(String),
        year_month: String(item.months[0] ?? 1),
        day_of_month: String(item.day_of_month ?? 0),
        id: String(item.id),
        original: item,
    })), [items]);
    useEffect(() => { tableController.current?.reload(data); }, [data]);
    const originalOf = (item: Item) => (item.original ?? item) as RecurringActivity;
    const tableConfig: ModuleConfig = {
        listTitle: t('Recurring project activities'), titleKey: 'name', subtitleKeys: [], defaultView: 'table', editMode: 'popup', perPage: 10,
        persistState: false, searchKeys: ['name', 'description'],
        columns: [
            { key: 'name', label: t('Name'), sortable: true, form: 'both', required: true, maxLength: 255, pattern: '.*\\S.*' },
            { key: 'description', label: t('Description'), form: 'both', type: 'textarea' },
            { key: 'responsible_user_id', label: t('Responsible'), sortable: true, form: 'both', type: 'person_name', options: [{ value: '0', label: t('None') }, ...config.users.map(user => ({ value: String(user.id), label: user.name }))] },
            { key: 'estimated_cost', label: t('Estimated cost'), listHidden: true, form: 'both', type: 'number', min: 0, max: 99999999.99, step: 0.01 },
            { key: 'estimated_hours', label: t('Estimated hours'), listHidden: true, form: 'both', type: 'number', min: 0, max: 4294967295, step: 1 },
            { key: 'frequency', label: t('Recurrence'), form: 'both', required: true, type: 'select',
                options: ['daily', 'weekly', 'monthly', 'yearly'].map((value, index) => ({ value, label: t(['Daily', 'Weekly', 'Monthly', 'Yearly'][index]) })),
                help: t('One unfinished activity at a time. Missed occurrences are skipped. Start and due dates are the scheduled day.'),
                render: item => {
                    const activity = originalOf(item);
                    return <>{t(activity.frequency === 'daily' ? 'Daily' : activity.frequency === 'weekly' ? 'Weekly' : activity.frequency === 'yearly' ? 'Yearly' : 'Monthly')}
                        {activity.frequency === 'weekly' && activity.weekday && `: ${t(weekdays[activity.weekday - 1])}`}
                        {(activity.frequency === 'monthly' || activity.frequency === 'yearly') && <>
                            <div>{activity.months.map(month => t(monthNames[month - 1])).join(', ')}</div>
                            {activity.day_of_month ?? t('Last day of the month')}
                        </>}
                    </>;
                } },
            { key: 'weekday', label: t('Weekday'), form: 'both', required: true, type: 'select', options: weekdays.map((day, index) => ({ value: String(index + 1), label: t(day) })), listHidden: true },
            { key: 'months', label: t('Months'), form: 'both', required: true, type: 'select', multiple: true, options: monthOptions, listHidden: true },
            { key: 'year_month', label: t('Month'), form: 'both', required: true, type: 'select', options: monthOptions, listHidden: true },
            { key: 'day_of_month', label: t('Day of month'), form: 'both', type: 'select', options: [{ value: '0', label: t('Last day of the month') }, ...Array.from({ length: 31 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))], help: t('Shorter months use the last day of the month'), listHidden: true },
        ],
        tableColumns: ['name', 'description', 'responsible_user_id', 'frequency'],
        detailSections: [], filters: [],
        newItemDefaults: {
            name: '', description: '', responsible_user_id: String(config.currentUserId), estimated_cost: '', estimated_hours: '',
            frequency: 'monthly', weekday: '1', months: monthOptions.map(option => option.value), year_month: '1', day_of_month: '0',
        },
        permissions: {
            create: editable && !!config.canCreateAction,
            update: item => editable && originalOf(item).access.update,
            delete: item => editable && originalOf(item).access.delete,
        },
        bulkActions: false, externallyManagedData: true,
        deleteDescription: () => t('Delete this recurrence? Existing activities will be kept.'),
        formState: draft => ({
            hidden: [
                ...(draft.frequency === 'weekly' ? [] : ['weekday']),
                ...(draft.frequency === 'monthly' ? [] : ['months']),
                ...(draft.frequency === 'yearly' ? [] : ['year_month']),
                ...(['monthly', 'yearly'].includes(draft.frequency) ? [] : ['day_of_month']),
            ],
        }),
        events: {
            onCreated: item => save(item),
            onUpdated: (item, previous) => save(item, originalOf(previous)),
            onDeleted: async item => {
                const activity = originalOf(item);
                await runTableOperation(mutate, () => remove('RecurringProjectActivity', activity.id), 'Could not delete.');
            },
        },
    };
    return <Card className="mt-3">
        {error && <div className="alert alert-danger" role="alert">{error} <Btn variant="outline" onClick={() => setRevision(value => value + 1)}>{t('Retry')}</Btn></div>}
        {loading ? <p role="status">{t('Loading data…')}</p> : !error && <TableModule config={tableConfig} data={data} controllerRef={tableController} />}
    </Card>;
}
