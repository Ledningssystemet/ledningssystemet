import React, { useEffect, useMemo, useRef, useState } from 'react';
import { confirmAction, create, dateValue, nameOf, remove, runTableOperation, t, todayDate, update, type Action, type Configuration, type Project, type Risk, type Run, type WorkPackage } from './api';
import { Badge, Card, Input, Label, Options, Select, Textarea } from '../../components/ui';
import { RecurringActivities } from './RecurringActivities';
import { TableModule } from '../../components/table/TableModule';
import type { Item, ModuleConfig, ModuleController } from '../../components/table/helpers/types';

export const activityValues = (item: Action | undefined, currentUserId: number) => {
    const today = todayDate();
    return {
        name: item?.name ?? '',
        description: item?.description ?? '',
        responsible_user_id: String(item ? item.responsible_user_id ?? '' : currentUserId),
        startdate: item ? dateValue(item.startdate) : today,
        due: item ? dateValue(item.due) : today,
        estimated_cost: String(item?.estimated_cost ?? ''),
        estimated_hours: String(item?.estimated_hours ?? ''),
        risks: item?.risks.map(risk => risk.id) ?? [],
    };
};
export type ActivityValues = ReturnType<typeof activityValues>;

type ActivityPayload = Omit<ActivityValues, 'responsible_user_id' | 'startdate' | 'due' | 'estimated_cost' | 'estimated_hours'> & {
    project_id: number;
    responsible_user_id: number | null;
    startdate: string | null;
    due: string | null;
    estimated_cost: number | null;
    estimated_hours: number | null;
};

export function activityPayload(form: ActivityValues, projectId: number): ActivityPayload;
export function activityPayload(form: ActivityValues, projectId: number, includeRisks: false): Omit<ActivityPayload, 'risks'>;
export function activityPayload(form: ActivityValues, projectId: number, includeRisks = true) {
    const { risks, ...fields } = form;
    return {
        ...fields,
        ...(includeRisks ? { risks } : {}),
        name: form.name.trim(),
        project_id: projectId,
        responsible_user_id: Number(form.responsible_user_id) || null,
        startdate: form.startdate || null,
        due: form.due || null,
        estimated_cost: form.estimated_cost === '' ? null : Number(form.estimated_cost),
        estimated_hours: form.estimated_hours === '' ? null : Number(form.estimated_hours),
    };
}

export function ActivityFields({ form, onChange, config, risks, dates = true }: {
    form: ActivityValues; onChange: (form: ActivityValues) => void; config: Configuration; risks?: Risk[]; dates?: boolean;
}) {
    const field = (key: Exclude<keyof ActivityValues, 'risks'>, value: string) => onChange({ ...form, [key]: value });
    return <div className="row">
        <div className="col-md-6"><Label text={t('Name')}><Input required maxLength={255} value={form.name} onChange={event => field('name', event.target.value)} /></Label></div>
        <div className="col-md-6"><Label text={t('Responsible')}><Select value={form.responsible_user_id} onChange={event => field('responsible_user_id', event.target.value)}><Options items={config.users} /></Select></Label></div>
        {dates && <div className="col-md-6"><Label text={t('Start date')}><Input type="date" value={form.startdate} onChange={event => field('startdate', event.target.value)} /></Label></div>}
        {dates && <div className="col-md-6"><Label text={t('Due')}><Input type="date" min={form.startdate || undefined} value={form.due} onChange={event => field('due', event.target.value)} /></Label></div>}
        <div className="col-md-6"><Label text={t('Estimated cost')}><Input type="number" min={0} max={99999999.99} step="0.01" value={form.estimated_cost} onChange={event => field('estimated_cost', event.target.value)} /></Label></div>
        <div className="col-md-6"><Label text={t('Estimated hours')}><Input type="number" min={0} max={4294967295} step={1} value={form.estimated_hours} onChange={event => field('estimated_hours', event.target.value)} /></Label></div>
        {risks && config.canReadRisks && <div className="col-12"><Label text={t('Linked risks')}><Select multiple value={form.risks.map(String)} onChange={event => onChange({ ...form, risks: Array.from(event.target.selectedOptions, option => Number(option.value)) })}><Options items={risks} empty={false} /></Select></Label></div>}
        <div className="col-12"><Label text={t('Description')}><Textarea rows={3} value={form.description} onChange={event => field('description', event.target.value)} /></Label></div>
    </div>;
}

function ActivityTable({ actions, project, risks, config, blockedActivityIds, run }: {
    actions: Action[]; project: Project; risks: Risk[]; config: Configuration;
    blockedActivityIds: Set<number>; run: Run;
}) {
    const editable = !project.archived_at && project.access.update;
    const approvedRiskIds = new Set(risks.filter(risk => risk.assessed_at).map(risk => risk.id));
    const hasApprovedRisk = (item: Action) => item.risks.some(risk => approvedRiskIds.has(risk.id));
    const controller = useRef<ModuleController | null>(null);
    const data = useMemo<Item[]>(() => actions.map(item => ({
        name: item.name,
        description: item.description ?? '',
        responsible_user_id: String(item.responsible_user_id ?? 0),
        startdate: dateValue(item.startdate),
        due: dateValue(item.due),
        estimated_cost: item.estimated_cost ?? '',
        estimated_hours: item.estimated_hours ?? '',
        risks: item.risks.map(risk => String(risk.id)),
        status: t(item.completed_at ? 'Finished' : 'Planned'),
        id: String(item.id),
        original: item,
    })), [actions]);
    useEffect(() => { controller.current?.reload(data); }, [data]);
    const originalOf = (item: Item) => (item.original ?? item) as Action;
    const save = async (item: Item, previous?: Action) => {
        const values: ActivityValues = {
            name: item.name, description: item.description ?? '', responsible_user_id: String(item.responsible_user_id ?? ''),
            startdate: item.startdate ?? '', due: item.due ?? '', estimated_cost: String(item.estimated_cost ?? ''),
            estimated_hours: String(item.estimated_hours ?? ''), risks: (item.risks ?? []).map(Number),
        };
        const payload = previous && config.canReadRisks ? activityPayload(values, project.id) : activityPayload(values, project.id, false);
        await runTableOperation(run, () => previous ? update('ProjectActivity', previous.id, payload) : create('ProjectActivity', payload), 'Could not save.');
    };
    const activityDetails = (item: Action) => <span className="text-break">{item.recurring_project_activity_id && <Badge>{t('Recurring project activity')}</Badge>}<span className="d-block text-muted small" style={{ whiteSpace: 'pre-wrap' }}>{item.description}</span><span className="d-flex flex-wrap gap-1 mt-1">{item.risks.map(risk => <Badge key={risk.id}>RISK-{risk.id}: {risk.name}</Badge>)}</span>{blockedActivityIds.has(item.id) && <span className="d-block text-muted small mt-1">{t('Reopen all completed work packages containing this activity before reopening it')}</span>}</span>;
    const configTable: ModuleConfig = {
        listTitle: t('Activities'), titleKey: 'name', subtitleKeys: [], defaultView: 'table', editMode: 'popup', perPage: 10,
        persistState: false, searchKeys: ['name', 'description'],
        columns: [
            { key: 'name', label: t('Name'), sortable: true, form: 'both', required: true, maxLength: 255, pattern: '.*\\S.*', render: item => <>{originalOf(item).name}{activityDetails(originalOf(item))}</> },
            { key: 'description', label: t('Description'), form: 'both', type: 'textarea', render: item => activityDetails(originalOf(item)) },
            { key: 'responsible_user_id', label: t('Responsible'), sortable: true, form: 'both', type: 'person_name', options: [{ value: '0', label: t('None') }, ...config.users.map(user => ({ value: String(user.id), label: user.name }))] },
            { key: 'startdate', label: t('Start date'), sortable: true, form: 'both', type: 'date' },
            { key: 'due', label: t('Due'), sortable: true, form: 'both', type: 'date' },
            { key: 'estimated_cost', label: t('Estimated cost'), form: 'both', type: 'number', min: 0, max: 99999999.99, step: 0.01 },
            { key: 'estimated_hours', label: t('Estimated hours'), form: 'both', type: 'number', min: 0, max: 4294967295, step: 1 },
            ...(config.canReadRisks ? [{ key: 'risks', label: t('Linked risks'), form: 'edit' as const, type: 'select' as const, multiple: true, options: risks.map(risk => ({ value: String(risk.id), label: risk.name, disabled: !!risk.assessed_at })), listHidden: true }] : []),
            { key: 'status', label: t('Status'), render: item => <Badge tone={originalOf(item).completed_at ? 'ok' : 'warn'}>{item.status}</Badge> },
        ],
        tableColumns: ['name', 'responsible_user_id', 'startdate', 'due', 'estimated_cost', 'estimated_hours', 'status'],
        detailSections: [], filters: [], newItemDefaults: activityValues(undefined, config.currentUserId),
        permissions: {
            create: editable && !!config.canCreateAction,
            update: item => {
                const activity = originalOf(item);
                return editable && activity.access.update && !activity.completed_at;
            },
            delete: item => {
                const activity = originalOf(item);
                return editable && activity.access.delete && !blockedActivityIds.has(activity.id) && !hasApprovedRisk(activity);
            },
        },
        bulkActions: false, externallyManagedData: true,
        events: {
            onCreated: item => save(item),
            onUpdated: (item, previous) => save(item, originalOf(previous)),
            onDeleted: async item => {
                const activity = originalOf(item);
                await runTableOperation(run, () => remove('ProjectActivity', activity.id), 'Could not delete.');
            },
        },
        rowCommands: [
            { label: t('Finish'), visible: item => {
                const activity = originalOf(item);
                return !project.archived_at && activity.access.update && !activity.completed_at && !blockedActivityIds.has(activity.id);
            }, onClick: item => toggleCompleted(originalOf(item), run) },
            { label: t('Reopen'), visible: item => {
                const activity = originalOf(item);
                return !project.archived_at && activity.access.update && !!activity.completed_at && !blockedActivityIds.has(activity.id);
            }, onClick: item => toggleCompleted(originalOf(item), run) },
        ],
    };
    return <TableModule config={configTable} data={data} controllerRef={controller} />;
}

function toggleCompleted(item: Action, run: Run) {
    confirmAction(item.completed_at ? 'Are you sure that you want to reopen this activity?' : 'Are you sure that you want to mark this activity as completed?', () => {
        void run(() => update('ProjectActivity', item.id, {
            completed_at: item.completed_at ? null : new Date().toISOString().slice(0, 19).replace('T', ' '),
        }));
    }, item.completed_at ? 'Reopen action' : 'Finish action');
}

export function ProjectActions({ actions, project, risks, workPackages = [], config, run }: {
    actions: Action[]; project: Project; risks: Risk[]; workPackages?: WorkPackage[]; config: Configuration; run: Run;
}) {
    const [showCompleted, setShowCompleted] = useState(false);
    return <><Card>
        {actions.some(item => item.completed_at) && <label className="form-check mb-3">
            <input className="form-check-input me-2" type="checkbox" checked={showCompleted} onChange={event => setShowCompleted(event.target.checked)} />
            {t('Show completed activities')}
        </label>}
        <ActivityTable
            actions={showCompleted ? actions : actions.filter(item => !item.completed_at)}
            blockedActivityIds={new Set(workPackages.filter(item => item.completed_at).flatMap(item => item.activities.map(activity => activity.id)))}
            config={config}
            project={project} risks={risks} run={run}
        />
    </Card><RecurringActivities project={project} config={config} run={run} /></>;
}
