import React, { useRef, useState } from 'react';
import { Check, Link2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { action, confirmAction, create, dateValue, errorMessage, nameOf, remove, runTableOperation, t, update, type Action, type Configuration, type Id, type Project, type ProjectSummary, type Risk, type Run } from './api';
import type { Item } from '../../components/table/helpers/types';
import { btnOutline, btnPrimary } from '../../components/table/helpers/styles';
import {
    Badge,
    Btn,
    Card,
    ExpandableDescription,
    Icon,
    Input,
    Label,
    MultiSelect2,
    Options,
    Popup,
    RiskMatrix,
    SectionTitle,
    Select,
    Textarea,
} from '../../components/ui';
import { ActivityFields, activityPayload, activityValues, type ActivityValues } from './ActionPlanPicker';
import { CalendarDays, ChartGantt, FolderOpen, LayoutDashboard, ListChecks, PanelsTopLeft, TriangleAlert, Users } from 'lucide-react';
import { Tabs, type TabItem } from '../../components/tabs';
import { ProjectTable } from './ProjectTable';

export function ProjectHeader({ project, projects, config, tab, loading, onSelect, onTab }: {
    project?: ProjectSummary; projects: ProjectSummary[]; config: Configuration; tab: string; loading: boolean;
    onSelect: (id: Id | null) => void; onTab: (tab: string) => void;
}) {
    const tabs: TabItem[] = [
        { value: 'overview', label: t('Overview'), icon: LayoutDashboard },
        { value: 'team', label: t('Team'), icon: Users },
        ...(config.canReadRisks ? [{ value: 'risks', label: t('Risks'), icon: TriangleAlert }] : []),
        ...(config.canReadActions ? [{ value: 'actions', label: t('Activities'), icon: ListChecks }] : []),
        ...(config.canReadWorkPackages ? [{ value: 'work-packages', label: t('Work packages'), icon: PanelsTopLeft }] : []),
        ...(config.canReadWorkPackages || config.canReadActions ? [{ value: 'gantt', label: t('Gantt'), icon: ChartGantt }] : []),
        { value: 'meetings', label: t('Meetings'), icon: CalendarDays },
        { value: 'files', label: t('Files'), icon: FolderOpen },
    ];
    return <header className="pm-header">
        <select className="pm-project-select" aria-label={t('Select project')} value={project?.id ?? ''} disabled={loading} onChange={event => onSelect(Number(event.target.value) || null)}>
            <option value="">{t('All projects')}</option>
            {projects.map(item => <option key={item.id} value={item.id} title={item.description || undefined}>{item.name}{item.archived_at ? ` (${t('Archived')})` : ''}</option>)}
        </select>
        <div className="pm-header-main">
            <div className="pm-header-copy">
                <div className="pm-eyebrow">{t('Project')}</div>
                <h1 className="pm-project-title">{project?.name ?? t('Projects')}</h1>
                {project && <div className="pm-header-meta">{nameOf(config.users, project.responsible_user_id)} · {dateValue(project.start_date)}{project.end_date && ` – ${dateValue(project.end_date)}`}{project.archived_at && <> · {t('Archived')}</>}</div>}
                {project?.description && <ExpandableDescription text={project.description} className="pm-project-row-description text-break" />}
            </div>
        </div>
        {project && <Tabs items={tabs} label={t('Project')} value={tab} onValueChange={onTab} className="mx-3 sm:mx-7" />}
    </header>;
}

export function Overview({ project, risks, actions, config }: { project: Project; risks: Risk[]; actions: Action[]; config: Configuration }) {
    const plannedActions = actions.filter(item => !item.completed_at);
    const stats = [
        ...(config.canReadRisks ? [{ label: t('Open risks'), value: risks.filter(risk => !risk.assessed_at).length, detail: `${risks.length} ${t('risks in total')}`, tone: 'warn', icon: 'warning' }] : []),
        ...(config.canReadActions ? [{ label: t('Activities'), value: actions.length, detail: `${actions.filter(item => item.completed_at).length} ${t('finished')}`, tone: 'info', icon: 'checklist' }] : []),
        { label: t('Participants'), value: project.users.length, detail: nameOf(config.users, project.responsible_user_id), tone: 'neutral', icon: 'group' },
        ...(config.canReadRisks ? [{ label: t('Approved risks'), value: risks.filter(risk => risk.assessed_at).length, detail: t('Approved'), tone: 'ok', icon: 'verified' }] : []),
    ];
    return <>
        <div className="pm-stats">{stats.map(stat => <Card className={`pm-stat pm-stat-${stat.tone}`} key={stat.label}><div className="pm-stat-label"><span>{stat.label}</span><Icon name={stat.icon} /></div><div className="pm-stat-value">{stat.value}</div><div className="pm-stat-detail">{stat.detail}</div></Card>)}</div>
        <div className="pm-overview-grid">
            <Card><SectionTitle title={t('Risk matrix')} />
                <RiskMatrix probabilities={config.probabilities} consequences={config.consequences}
                    cells={config.probabilities.flatMap(probability => config.consequences.map(consequence => {
                        const level = config.riskMappings.find(item => item.probability_level_id === probability.id && item.consequence_level_id === consequence.id);
                        return { probabilityId: probability.id, consequenceId: consequence.id, level: level?.name, color: level?.color,
                            count: project.riskdistribution[probability.id]?.[consequence.id]?.count || 0 };
                    }))} />
            </Card>
            <Card><SectionTitle title={t(config.canReadActions ? 'Planned activities' : 'Project')} />
                {config.canReadActions ? <ul className="pm-activity-list">
                    {plannedActions.map(item => <li key={item.id} className="pm-activity">
                        <div className="pm-activity-heading"><span>{item.name}</span><Badge tone={item.completed_at ? 'ok' : 'muted'}>{t(item.completed_at ? 'Finished' : 'Planned')}</Badge></div>
                        {item.description && <div className="pm-activity-detail">{item.description}</div>}
                        <div className="pm-activity-detail">{nameOf(config.users, item.responsible_user_id)} · {dateValue(item.due)}</div>
                    </li>)}
                    {!plannedActions.length && <li className="text-muted">{t('No actions')}</li>}
                </ul> : <ProjectDetails project={project} config={config} />}
            </Card>
        </div>
    </>;
}

function ProjectDetails({ project, config }: { project: Project; config: Configuration }) {
    return <dl className="pm-project-details row mb-0">
        <div className="col-12"><dt>{t('Responsible user')}</dt><dd>{nameOf(config.users, project.responsible_user_id) || t('None')}</dd></div>
        <div className="col-12"><dt>{t('Description')}</dt><dd className="text-break" style={{ whiteSpace: 'pre-wrap' }}>{project.description || '—'}</dd></div>
        <div className="col-md-6"><dt>{t('Start date')}</dt><dd>{dateValue(project.start_date) || '—'}</dd></div>
        <div className="col-md-6"><dt>{t('End date')}</dt><dd>{dateValue(project.end_date) || '—'}</dd></div>
    </dl>;
}

function projectRiskOwners(project: Project, users: Configuration['users']) {
    const participants = new Set(project.users.map(user => user.id));
    const owners = new Map(users.map(user => [user.id, user]));
    project.users.forEach(user => owners.set(user.id, user));
    return Array.from(owners.values()).map(user => ({ ...user, disabled: !participants.has(user.id) }));
}

export function RiskForm({ risk, project, actions = [], config, run, onSaved, onCancel }: {
    risk?: Risk; project: Project; actions?: Action[]; config: Configuration; run: Run; onSaved: () => void; onCancel: () => void;
}) {
    const projectParticipants = project.users ?? [];
    const riskOwners = projectRiskOwners(project, config.users);
    const defaultRiskOwnerId = risk ? risk.riskowner_id : project.responsible_user_id;
    const linkedActions = config.canReadActions ? actions.filter(item => item.risks.some(link => link.id === risk?.id)) : [];
    const [activities, setActivities] = useState<{ key: number; values: ActivityValues; dirty: boolean; editable: boolean; removed?: boolean }[]>(
        linkedActions.map(item => ({
            key: item.id, values: activityValues(item, config.currentUserId), dirty: false, editable: item.access.update && !item.completed_at,
        })),
    );
    const nextActivityKey = useRef(0);
    const savedRiskId = useRef(risk?.id);
    const savedActivityIds = useRef(new Map<number, number>());
    const availableActivities = config.canReadActions && project.access.write
        ? actions.filter(item => item.access.update && !activities.some(activity => activity.key === item.id && !activity.removed))
        : [];
    const [form, setForm] = useState({
        name: risk?.name ?? '',
        riskowner_id: String(defaultRiskOwnerId !== null && riskOwners.some(owner => owner.id === defaultRiskOwnerId) ? defaultRiskOwnerId : ''),
        probability_id: String(risk?.probability_id ?? ''), consequence_id: String(risk?.consequence_id ?? ''),
        scenariodescription: risk?.scenariodescription ?? '', consequencedescription: risk?.consequencedescription ?? '',
        note: risk?.note ?? '',
    });
    const field = (key: keyof typeof form, value: string) => setForm(previous => ({ ...previous, [key]: value }));
    return <form onSubmit={async event => {
        event.preventDefault();
        const payload = {
            ...form, name: form.name.trim(), project_id: project.id,
            riskowner_id: Number(form.riskowner_id) || null,
            probability_id: Number(form.probability_id) || null, consequence_id: Number(form.consequence_id) || null,
        };
        if (await run(async () => {
            if (savedRiskId.current) {
                await update('ProjectRisk', savedRiskId.current, payload);
            } else {
                const { data } = await create('ProjectRisk', payload);
                if (typeof data.id !== 'number') throw new Error(t('Unexpected API response'));
                savedRiskId.current = data.id;
            }
            const riskId = savedRiskId.current;
            if (typeof riskId !== 'number') throw new Error(t('Unexpected API response'));
            try {
                for (const activity of activities.filter(item => item.dirty)) {
                    const id = savedActivityIds.current.get(activity.key) ?? (activity.key > 0 ? activity.key : undefined);
                    if (activity.removed) {
                        if (id) await update('ProjectActivity', id, { risks: activity.values.risks.filter(link => link !== riskId) });
                        continue;
                    }
                    const values = activityPayload(activity.values, project.id);
                    values.risks = Array.from(new Set([...values.risks, riskId]));
                    if (id) {
                        await update('ProjectActivity', id, values);
                    } else {
                        const { data } = await create('ProjectActivity', values);
                        if (typeof data.id !== 'number') throw new Error(t('Unexpected API response'));
                        savedActivityIds.current.set(activity.key, data.id);
                    }
                }
            } catch (error) {
                throw new Error(`${t('Risk saved, but some activities could not be saved. Retry saving to finish.')} ${errorMessage(error)}`);
            }
        })) onSaved();
    }}>
        <fieldset className="pm-form-section"><legend>{t('Risk details')}</legend><div className="row">
            <div className="col-md-6"><Label text={t('Name')}><Input required maxLength={255} value={form.name} onChange={event => field('name', event.target.value)} /></Label></div>
            <div className="col-md-6"><Label text={t('Risk owner')}><Select value={form.riskowner_id} onChange={event => field('riskowner_id', event.target.value)}><Options items={riskOwners} /></Select></Label></div>
            <div className="col-md-6"><Label text={t('Risk scenario')}><Textarea required rows={3} value={form.scenariodescription} onChange={event => field('scenariodescription', event.target.value)} /></Label></div>
            <div className="col-md-6"><Label text={t('Consequence description')}><Textarea rows={3} value={form.consequencedescription} onChange={event => field('consequencedescription', event.target.value)} /></Label></div>
        </div></fieldset>
        <fieldset className="pm-form-section"><legend>{t('Current risk assessment')}</legend><div className="row">
            <div className="col-md-6"><Label text={t('Probability')}><Select value={form.probability_id} onChange={event => field('probability_id', event.target.value)}><Options items={config.probabilities} /></Select></Label></div>
            <div className="col-md-6"><Label text={t('Consequence')}><Select value={form.consequence_id} onChange={event => field('consequence_id', event.target.value)}><Options items={config.consequences} /></Select></Label></div>
        </div></fieldset>
        {config.canReadActions && <fieldset className="pm-form-section"><legend>{t('Planned activities')}</legend>
            {project.access.write && <Label text={t('Link existing activity')}><Select aria-label={t('Link existing activity')} value="" disabled={!availableActivities.length} onChange={event => {
                const selected = availableActivities.find(item => item.id === Number(event.target.value));
                if (selected) setActivities(previous => previous.some(item => item.key === selected.id)
                    ? previous.map(item => item.key === selected.id ? { ...item, removed: false, dirty: true } : item) : [...previous, {
                    key: selected.id, values: activityValues(selected, config.currentUserId), dirty: true, editable: !selected.completed_at,
                }]);
            }}>
                <option value="">{t('Link existing activity')}</option>
                <Options items={availableActivities} empty={false} />
            </Select></Label>}
            {activities.filter(activity => !activity.removed).map(activity => {
                const canUnlink = !risk?.assessed_at && project.access.write
                    && (activity.key < 0 || actions.some(item => item.id === activity.key && item.access.update));
                return <fieldset className="border rounded p-3 mb-3" key={activity.key} disabled={!activity.editable && !canUnlink}>
                    <legend className="float-none w-auto px-2 h6">{activity.values.name || t('Add new activity')}</legend>
                    <fieldset className="border-0 p-0 m-0" disabled={!activity.editable}>
                        <ActivityFields form={activity.values} config={config} onChange={values => setActivities(previous => previous.map(item => item.key === activity.key ? { ...item, values, dirty: true } : item))} />
                    </fieldset>
                    {canUnlink && <Btn variant="ghost" onClick={() => setActivities(previous => previous.map(item => item.key === activity.key ? { ...item, removed: true, dirty: true } : item))}>{t('Unlink activity')}</Btn>}
                </fieldset>;
            })}
            {!activities.some(activity => !activity.removed) && <p className="text-muted">{t('No actions')}</p>}
            {project.access.write && config.canCreateAction && <Btn variant="outline" onClick={() => {
                const key = --nextActivityKey.current;
                setActivities(previous => [...previous, { key, values: activityValues(undefined, config.currentUserId), dirty: true, editable: true }]);
            }}><Icon name="add" />{t('Add new activity')}</Btn>}
        </fieldset>}
        <fieldset className="pm-form-section"><legend>{t('Notes')}</legend>
            <Label text={t('Note')}><Textarea rows={3} value={form.note} onChange={event => field('note', event.target.value)} /></Label>
        </fieldset>
        <div className="d-flex gap-2"><Btn type="submit" disabled={!form.name.trim()}>{t('Save')}</Btn><Btn variant="ghost" onClick={onCancel}>{t('Cancel')}</Btn></div>
    </form>;
}

function RiskAssessmentMatrix({ risk, config }: { risk: Risk; config: Configuration }) {
    return <div style={{ maxWidth: 240 }}><RiskMatrix probabilities={config.probabilities} consequences={config.consequences}
        selected={risk.probability_id !== null && risk.consequence_id !== null
            ? { probabilityId: risk.probability_id, consequenceId: risk.consequence_id } : null}
        cells={config.riskMappings.map(level => ({ probabilityId: level.probability_level_id, consequenceId: level.consequence_level_id, level: level.name, color: level.color }))} /></div>;
}

function RiskTreatmentActivities({ risk, risks, project, actions, config, run }: {
    risk: Risk; risks: Risk[]; project: Project; actions: Action[]; config: Configuration; run: Run;
}) {
    const linked = actions.filter(item => item.risks.some(link => link.id === risk.id));
    const approvedRiskIds = new Set(risks.filter(item => item.assessed_at).map(item => item.id));
    const hasApprovedRisk = (item: Action) => item.risks.some(link => approvedRiskIds.has(link.id));
    const canCreate = !risk.assessed_at && !project.archived_at && project.access.write && !!config.canCreateAction;
    const available = !risk.assessed_at && config.canReadActions && !project.archived_at && project.access.write
        ? actions.filter(item => item.access.update && !item.risks.some(link => link.id === risk.id))
        : [];
    const [adding, setAdding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [linking, setLinking] = useState(false);
    const [linkError, setLinkError] = useState<string | null>(null);
    const [selectedActivityIds, setSelectedActivityIds] = useState<number[]>([]);
    const [unlinkTarget, setUnlinkTarget] = useState<Action | null>(null);
    const [unlinking, setUnlinking] = useState(false);
    const [unlinkError, setUnlinkError] = useState<string | null>(null);
    const [form, setForm] = useState(() => activityValues(undefined, config.currentUserId));

    const linkActivities = async () => {
        const selected = available.filter(item => selectedActivityIds.includes(item.id) && !item.completed_at);
        if (!selected.length || linking) return;

        setLinking(true);
        setLinkError(null);
        try {
            await runTableOperation(run, async () => {
                for (const activity of selected) {
                    const risks = Array.from(new Set([...activity.risks.map(item => item.id), risk.id]));
                    await update('ProjectActivity', activity.id, { risks });
                }
            }, 'Could not save.');
            setSelectedActivityIds([]);
        } catch (error) {
            setLinkError(errorMessage(error));
        } finally {
            setLinking(false);
        }
    };

    const unlinkActivity = async (deleteActivity: boolean) => {
        if (!unlinkTarget || unlinking) return;

        setUnlinking(true);
        setUnlinkError(null);
        try {
            await runTableOperation(run, () => deleteActivity
                ? remove('ProjectActivity', unlinkTarget.id)
                : update('ProjectActivity', unlinkTarget.id, {
                    risks: unlinkTarget.risks.filter(item => item.id !== risk.id).map(item => item.id),
                }), 'Could not save.');
            setUnlinkTarget(null);
        } catch (error) {
            setUnlinkError(errorMessage(error));
        } finally {
            setUnlinking(false);
        }
    };

    return <div>
        {linked.length
            ? <div className="d-flex flex-wrap align-items-start gap-2">{linked.map(item => <React.Fragment key={item.id}>
                {!risk.assessed_at && project.access.write && item.access.update && <Popup
                    title={t('Unlink activity')}
                    trigger={<button type="button" className={`ls-badge ls-badge-${item.completed_at ? 'ok' : 'info'} gap-1 border-0 cursor-pointer`} aria-label={`${t('Unlink activity')}: ${item.name}`} title={t('Unlink activity')}><span>{item.name}</span><Trash2 className="h-3.5 w-3.5" /></button>}
                    open={unlinkTarget?.id === item.id}
                    onOpenChange={open => {
                        if (!open && unlinking) return;
                        setUnlinkTarget(open ? item : null);
                        setUnlinkError(null);
                    }}
                >
                    <p>{t('Should this activity also be deleted from the project?')}</p>
                    {item.risks.length > 1 && <p className="text-muted">{t('Deleting this activity will also remove it from any other risks.')}</p>}
                    {unlinkError && <p className="alert alert-danger" role="alert">{unlinkError}</p>}
                    <div className="d-flex flex-wrap justify-content-end gap-2">
                        <button type="button" className={btnOutline} disabled={unlinking} onClick={() => setUnlinkTarget(null)}>{t('Cancel')}</button>
                        <button type="button" className={btnOutline} disabled={unlinking} onClick={() => { void unlinkActivity(false); }}>{t('Unlink only')}</button>
                        {item.access.delete && !hasApprovedRisk(item) && <button type="button" className={`${btnOutline} text-destructive`} disabled={unlinking} onClick={() => { void unlinkActivity(true); }}>{t('Unlink and delete activity')}</button>}
                    </div>
                </Popup>}
                {(risk.assessed_at || !project.access.write || !item.access.update) && <Badge tone={item.completed_at ? 'ok' : 'info'}>{item.name}</Badge>}
            </React.Fragment>)}</div>
            : null}
        {available.length > 0 && <>
            <Label text={t('Link existing activity')}>
                <MultiSelect2 items={available.map(item => ({ ...item, disabled: !!item.completed_at }))} values={selectedActivityIds} onChange={setSelectedActivityIds} label={t('Link existing activity')} />
            </Label>
            <button type="button" className={`${btnOutline} me-2 mb-2`} disabled={linking || !available.some(item => selectedActivityIds.includes(item.id) && !item.completed_at)} onClick={() => { void linkActivities(); }}>
                <Link2 className="h-4 w-4" />{t('Link selected activities')}
            </button>
        </>}
        {linkError && <p className="alert alert-danger mt-2 mb-0" role="alert">{linkError}</p>}
        {canCreate && <Popup
            title={t('Add new activity')}
            trigger={<button type="button" className={`${btnOutline} mt-2`} onClick={() => { setError(null); setAdding(true); }}><Plus className="h-4 w-4" />{t('Add new activity')}</button>}
            open={adding}
            onOpenChange={open => {
                if (!open && saving) return;
                setAdding(open);
                if (!open) setError(null);
            }}
        >
            <form onSubmit={async event => {
                event.preventDefault();
                if (!form.name.trim() || saving) return;
                setSaving(true);
                setError(null);
                try {
                    const payload = activityPayload(form, project.id);
                    payload.risks = Array.from(new Set([...payload.risks, risk.id]));
                    await runTableOperation(run, () => create('ProjectActivity', payload), 'Could not save.');
                    setForm(activityValues(undefined, config.currentUserId));
                    setAdding(false);
                } catch (error) {
                    setError(errorMessage(error));
                } finally {
                    setSaving(false);
                }
            }}>
                <ActivityFields form={form} onChange={setForm} config={config} />
                {error && <p className="alert alert-danger mt-2" role="alert">{error}</p>}
                <div className="d-flex gap-2 mt-2">
                    <button type="submit" className={btnPrimary} disabled={saving || !form.name.trim()}>{t(saving ? 'Saving…' : 'Save')}</button>
                    <button type="button" className={btnOutline} disabled={saving} onClick={() => { setError(null); setAdding(false); }}>{t('Cancel')}</button>
                </div>
            </form>
        </Popup>}
    </div>;
}

export function Risks({ project, risks, actions, config, run }: { project: Project; risks: Risk[]; actions: Action[]; config: Configuration; run: Run }) {
    const editable = !project.archived_at;
    const assessmentSection = t('Assessment section');
    const treatmentSection = t('Treatment section');
    const save = async (item: Item, previous?: Risk) => {
        const payload = {
            name: String(item.name).trim(),
            project_id: project.id,
            riskowner_id: Number(item.riskowner_id) || null,
            scenariodescription: item.scenario ? String(item.scenario).trim() : null,
            consequencedescription: item.consequence ? String(item.consequence).trim() : null,
            probability_id: Number(item.probability_id) || null,
            consequence_id: Number(item.consequence_id) || null,
            note: item.note ? String(item.note).trim() : null,
        };
        await runTableOperation(run, () => previous ? update('ProjectRisk', previous.id, payload) : create('ProjectRisk', payload), 'Could not save.');
    };
    return <Card><SectionTitle title={t('Risks')} />
        <ProjectTable title={t('Risks')} rows={risks} searchKeys={['name', 'scenario']} titleKey="name" hideStatusMessage defaultView="master-detail"
            formTabs={[t('Description'), assessmentSection, treatmentSection]}
            viewModes={{ masterDetail: true, table: false, list: true }} crud={{
                defaults: {
                    name: '', scenario: '', consequence: project.users.some(user => user.id === project.responsible_user_id) ? String(project.responsible_user_id) : '',
                    probability_id: '', consequence_id: '', note: '',
                },
                permissions: {
                    create: editable && project.access.write && !!config.canCreateRisk,
                    update: risk => editable && project.access.write && risk.access.update && !risk.assessed_at,
                    delete: risk => editable && risk.access.delete,
                },
                onCreated: item => save(item),
                onUpdated: (item, previous) => save(item, previous),
                onDeleted: async risk => {
                    await runTableOperation(run, () => remove('ProjectRisk', risk.id), 'Could not delete.');
                },
            }} columns={[
                { key: 'description_section', label: t('Description'), value: () => '', form: 'none', tableHidden: true,
                    fullWidth: true,
                    render: risk => <div className="rounded-md border bg-background p-3"><dl className="row mb-0">
                        <div className="col-md-6"><dt>{t('Risk scenario')}</dt><dd className="text-break" style={{ whiteSpace: 'pre-wrap' }}>{risk.scenariodescription || t('None')}</dd></div>
                        <div className="col-md-6"><dt>{t('Consequence description')}</dt><dd className="text-break" style={{ whiteSpace: 'pre-wrap' }}>{risk.consequencedescription || t('None')}</dd></div>
                    </dl></div> },
                { key: 'assessment_section', label: assessmentSection, value: () => '', form: 'none', tableHidden: true,
                    fullWidth: true,
                    render: risk => <div className="rounded-md border bg-background p-3"><div className="row g-3 align-items-center">
                        <dl className="col-md-5 row mb-0">
                            <div className="col-sm-6"><dt>{t('Risk owner')}</dt><dd>{nameOf(config.users, risk.riskowner_id) || t('None')}</dd></div>
                            <div className="col-sm-6"><dt>{t('Status')}</dt><dd>
                                <span className="d-flex flex-wrap align-items-center gap-1">
                                    <Badge tone={risk.assessed_at ? 'ok' : 'warn'}>{t(risk.assessed_at ? 'Approved' : 'Not assessed')}</Badge>
                                    {risk.risk_level && <span className="ls-badge" style={{ backgroundColor: `color-mix(in srgb, #${risk.risk_level.color} 25%, white)` }}>{risk.risk_level.name}</span>}
                                </span>
                                {risk.assessed_at && <span className="d-block text-muted small">{dateValue(risk.assessed_at)}</span>}
                            </dd></div>
                            <div className="col-sm-6"><dt>{t('Probability')}</dt><dd>{nameOf(config.probabilities, risk.probability_id) || t('Not assessed')}</dd></div>
                            <div className="col-sm-6"><dt>{t('Consequence')}</dt><dd>{nameOf(config.consequences, risk.consequence_id) || t('Not assessed')}</dd></div>
                        </dl>
                        <div className="col-md-7"><RiskAssessmentMatrix risk={risk} config={config} /></div>
                        <div className="col-12 d-flex justify-content-end gap-2">
                            {!!risk.assessed_at && risk.access.update && !project.archived_at
                                && <button type="button" className={btnOutline} onClick={() => confirmAction('Are you sure that you want to reassess this risk? The risk will be reopened for assessment.', () => { void run(() => action('ProjectRisk', risk.id, 'replace')); }, 'Reassess risk')}><RotateCcw className="h-4 w-4" />{t('Reassess risk')}</button>}
                        </div>
                    </div></div> },
                { key: 'treatment_section', label: treatmentSection, value: () => '', form: 'none', tableHidden: true,
                    fullWidth: true,
                    render: risk => {
                        return <div className="rounded-md border bg-background p-3">
                            <dl className="row g-3 mb-0">
                                <div className="col-12"><dt>{t('Planned activities')}</dt><dd><RiskTreatmentActivities risk={risk} risks={risks} project={project} actions={actions} config={config} run={run} /></dd></div>
                                <div className="col-12"><dt>{t('Note')}</dt><dd className="text-break rounded bg-light p-3 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{risk.note || t('None')}</dd></div>
                            </dl>
                            {!risk.assessed_at && risk.access.update && risk.riskowner_id === config.currentUserId && risk.probability_id && risk.consequence_id && !project.archived_at
                                && <div className="d-flex justify-content-end mt-3">
                                    <button type="button" className={`${btnOutline} px-2 py-1 text-xs`} onClick={() => confirmAction('Are you sure that you want to approve this risk?', () => { void run(() => action('ProjectRisk', risk.id, 'approve')); }, 'Approve risk')}>
                                        <Check className="h-4 w-4" />{t('Approve')}
                                    </button>
                                </div>}
                        </div>;
                    } },
                { key: 'name', label: t('Name'), value: risk => risk.name, sortable: true, form: 'both', tab: t('Description'), required: true, maxLength: 255, pattern: '.*\\S.*',
                    render: risk => <><span className="d-block">RISK-{risk.id}</span><strong>{risk.name}</strong></> },
                { key: 'status', label: t('Status'), value: risk => t(risk.assessed_at ? 'Approved' : 'Not assessed'), form: 'none', listHidden: true,
                    render: risk => <Badge tone={risk.assessed_at ? 'ok' : 'warn'}>{t(risk.assessed_at ? 'Approved' : 'Not assessed')}</Badge> },
                { key: 'scenario', label: t('Risk scenario'), value: risk => risk.scenariodescription, form: 'both', tab: t('Description'), listHidden: true, type: 'textarea', required: true,
                    render: risk => <span className="text-break">{risk.scenariodescription || t('None')}</span> },
                { key: 'consequence', label: t('Consequence description'), value: risk => risk.consequencedescription, form: 'both', tab: t('Description'), listHidden: true, type: 'textarea',
                    render: risk => <span className="text-break">{risk.consequencedescription || t('None')}</span> },
                { key: 'riskowner_id', label: t('Risk owner'), value: risk => String(risk.riskowner_id ?? ''), sortable: true, form: 'both', tab: assessmentSection, listHidden: true, type: 'select',
                    options: [{ value: '', label: t('None') }, ...projectRiskOwners(project, config.users).map(user => ({
                        value: String(user.id), label: user.name, disabled: user.disabled,
                    }))],
                    render: risk => nameOf(config.users, risk.riskowner_id) || t('None') },
                { key: 'probability_id', label: t('Probability'), value: risk => String(risk.probability_id ?? ''), form: 'both', tab: assessmentSection, listHidden: true, type: 'select',
                    options: [{ value: '', label: t('Not assessed') }, ...config.probabilities.map(level => ({ value: String(level.id), label: level.name }))],
                    render: risk => nameOf(config.probabilities, risk.probability_id) || t('Not assessed') },
                { key: 'consequence_id', label: t('Consequence'), value: risk => String(risk.consequence_id ?? ''), form: 'both', tab: assessmentSection, listHidden: true, type: 'select',
                    options: [{ value: '', label: t('Not assessed') }, ...config.consequences.map(level => ({ value: String(level.id), label: level.name }))],
                    render: risk => nameOf(config.consequences, risk.consequence_id) || t('Not assessed') },
                { key: 'assessment', label: t('Current risk assessment'), tableHidden: true, listHidden: true, form: 'none',
                    value: risk => `${nameOf(config.probabilities, risk.probability_id)} / ${nameOf(config.consequences, risk.consequence_id)}`,
                    render: risk => <RiskAssessmentMatrix risk={risk} config={config} /> },
                { key: 'linked_actions', label: t('Planned activities'), tableHidden: true, listHidden: true, form: 'none',
                    value: risk => actions.filter(item => item.risks.some(link => link.id === risk.id)).map(item => item.name),
                    render: risk => {
                        const linked = actions.filter(item => item.risks.some(link => link.id === risk.id));
                        return linked.length ? <div className="d-flex flex-wrap gap-1">{linked.map(item => <Badge key={item.id} tone={item.completed_at ? 'ok' : 'info'}>{item.name}</Badge>)}</div> : t('None');
                    } },
                { key: 'note', label: t('Note'), value: risk => risk.note, form: 'both', tab: treatmentSection, listHidden: true, type: 'textarea',
                    render: risk => <span className="text-break">{risk.note || t('None')}</span> },
            ]} />
    </Card>;
}

export function Team({ project, config, run }: { project: Project; config: Configuration; run: Run }) {
    const participants = project.users.map(user => ({ ...user, responsible: user.id === project.responsible_user_id }));
    const participantOptions = config.users
        .filter(user => user.enabled && !project.users.some(member => member.id === user.id))
        .map(user => ({ value: String(user.id), label: user.name }));
    const replaceParticipants = (next: { id: number; readonly: boolean }[]) => action('Project', project.id, 'updateparticipants', {
        users: next.filter(user => user.id !== project.responsible_user_id).map(({ id, readonly }) => ({ id, readonly })),
    });

    return <Card><SectionTitle title={t('Participants')} /><p className="text-muted">{t('Participants will be able to view the project and its related risks')}</p>
        <ProjectTable title={t('Participants')} rows={participants} searchKeys={['name']} crud={project.access.manageparticipants ? {
            defaults: { user_id: '' },
            permissions: {
                create: true,
                update: user => !user.responsible,
                delete: user => !user.responsible,
            },
            onCreated: async item => {
                const user = config.users.find(candidate => candidate.id === Number(item.user_id));
                if (!user || !user.enabled || participants.some(participant => participant.id === user.id))
                    throw new Error(t('Please select a participant'));
                await runTableOperation(run, () => replaceParticipants([
                    ...participants.map(({ id, readonly }) => ({ id, readonly })),
                    { id: user.id, readonly: false },
                ]), 'Could not save.');
            },
            onUpdated: async (item, previous) => {
                if (previous.responsible || !participants.some(user => user.id === previous.id))
                    throw new Error(t('The responsible user cannot be changed here'));
                await runTableOperation(run, () => replaceParticipants(participants.map(user => ({
                    id: user.id,
                    readonly: user.id === previous.id ? item.readonly === 'true' : user.readonly,
                }))), 'Could not save.');
            },
            onDeleted: async user => {
                if (user.responsible)
                    throw new Error(t('The responsible user cannot be changed here'));
                await runTableOperation(run, () => replaceParticipants(
                    participants.filter(participant => participant.id !== user.id).map(({ id, readonly }) => ({ id, readonly })),
                ), 'Could not save.');
            },
        } : undefined} columns={[
            { key: 'name', label: t('Name'), value: user => user.name, sortable: true, form: 'none' },
            { key: 'role', label: t('Role'), value: user => t(user.responsible ? 'Responsible user' : 'Participant'), render: user => <Badge tone={user.responsible ? 'info' : undefined}>{t(user.responsible ? 'Responsible user' : 'Participant')}</Badge>, form: 'none' },
            { key: 'user_id', label: t('Participant'), value: () => '', form: 'create', type: 'select', options: participantOptions, required: true, listHidden: true, tableHidden: true },
            { key: 'readonly', label: t('Access'), value: user => String(user.readonly), form: 'edit', type: 'select', options: [
                { value: 'false', label: t('Read/write') },
                { value: 'true', label: t('Read only') },
            ], render: user => t(user.readonly ? 'Read only' : 'Read/write') },
        ]} />
    </Card>;
}
