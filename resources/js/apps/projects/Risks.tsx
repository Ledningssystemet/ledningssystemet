import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Link2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { action, confirmAction, create, dateValue, errorMessage, nameOf, remove, runTableOperation, t, update, type Action, type Configuration, type Project, type Risk, type Run } from './api';
import { TableModule } from '../../components/table/TableModule';
import type { Item, ModuleConfig, ModuleController } from '../../components/table/helpers/types';
import { btnOutline, btnPrimary } from '../../components/table/helpers/styles';
import { Badge, Btn, Card, Icon, Input, Label, MultiSelect2, Options, Popup, RiskMatrix, SectionTitle, Select, Textarea } from '../../components/ui';
import { ActivityFields, activityPayload, activityValues, type ActivityValues } from './Activities';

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
    const availableActivities = config.canReadActions && project.access.update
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
            {project.access.update && <Label text={t('Link existing activity')}><Select aria-label={t('Link existing activity')} value="" disabled={!availableActivities.length} onChange={event => {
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
                const canUnlink = !risk?.assessed_at && project.access.update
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
            {project.access.update && config.canCreateAction && <Btn variant="outline" onClick={() => {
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
    const canCreate = !risk.assessed_at && !project.archived_at && project.access.update && !!config.canCreateAction;
    const available = !risk.assessed_at && config.canReadActions && !project.archived_at && project.access.update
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
                {!risk.assessed_at && item.access.update && <Popup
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
                {(risk.assessed_at || !project.access.update || !item.access.update) && <Badge tone={item.completed_at ? 'ok' : 'info'}>{item.name}</Badge>}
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
    const controller = useRef<ModuleController | null>(null);
    const data = useMemo<Item[]>(() => risks.map(risk => ({
        description_section: '',
        assessment_section: '',
        treatment_section: '',
        name: risk.name,
        status: t(risk.assessed_at ? 'Approved' : 'Not assessed'),
        scenario: risk.scenariodescription,
        consequence: risk.consequencedescription,
        riskowner_id: String(risk.riskowner_id ?? ''),
        probability_id: String(risk.probability_id ?? ''),
        consequence_id: String(risk.consequence_id ?? ''),
        assessment: `${nameOf(config.probabilities, risk.probability_id)} / ${nameOf(config.consequences, risk.consequence_id)}`,
        linked_actions: actions.filter(item => item.risks.some(link => link.id === risk.id)).map(item => item.name),
        note: risk.note,
        id: String(risk.id),
        original: risk,
    })), [risks, actions, config.probabilities, config.consequences]);
    useEffect(() => { controller.current?.reload(data); }, [data]);
    const originalOf = (item: Item) => (item.original ?? item) as Risk;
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
    const tableConfig: ModuleConfig = {
        listTitle: t('Risks'), titleKey: 'name', subtitleKeys: [], defaultView: 'master-detail', viewModes: { masterDetail: true, table: false },
        hideStatusMessage: true, editMode: 'popup', perPage: 10, persistState: false, searchKeys: ['name', 'scenario'],
        formTabs: [t('Description'), assessmentSection, treatmentSection],
        columns: [
                { key: 'description_section', label: t('Description'), form: 'none',
                    fullWidth: true,
                    render: item => { const risk = originalOf(item); return <div className="rounded-md border bg-background p-3"><dl className="row mb-0">
                        <div className="col-md-6"><dt>{t('Risk scenario')}</dt><dd className="text-break" style={{ whiteSpace: 'pre-wrap' }}>{risk.scenariodescription || t('None')}</dd></div>
                        <div className="col-md-6"><dt>{t('Consequence description')}</dt><dd className="text-break" style={{ whiteSpace: 'pre-wrap' }}>{risk.consequencedescription || t('None')}</dd></div>
                    </dl></div>; } },
                { key: 'assessment_section', label: assessmentSection, form: 'none',
                    fullWidth: true,
                    render: item => { const risk = originalOf(item); return <div className="rounded-md border bg-background p-3"><div className="row g-3 align-items-center">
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
                    </div></div>; } },
                { key: 'treatment_section', label: treatmentSection, form: 'none',
                    fullWidth: true,
                    render: item => {
                        const risk = originalOf(item);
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
                { key: 'name', label: t('Name'), sortable: true, form: 'both', tab: t('Description'), required: true, maxLength: 255, pattern: '.*\\S.*',
                    render: item => <><span className="d-block">RISK-{originalOf(item).id}</span><strong>{item.name}</strong></> },
                { key: 'status', label: t('Status'), form: 'none', listHidden: true,
                    render: item => <Badge tone={originalOf(item).assessed_at ? 'ok' : 'warn'}>{item.status}</Badge> },
                { key: 'scenario', label: t('Risk scenario'), form: 'both', tab: t('Description'), listHidden: true, type: 'textarea', required: true,
                    render: item => <span className="text-break">{originalOf(item).scenariodescription || t('None')}</span> },
                { key: 'consequence', label: t('Consequence description'), form: 'both', tab: t('Description'), listHidden: true, type: 'textarea',
                    render: item => <span className="text-break">{originalOf(item).consequencedescription || t('None')}</span> },
                { key: 'riskowner_id', label: t('Risk owner'), sortable: true, form: 'both', tab: assessmentSection, listHidden: true, type: 'select',
                    options: [{ value: '', label: t('None') }, ...projectRiskOwners(project, config.users).map(user => ({
                        value: String(user.id), label: user.name, disabled: user.disabled,
                    }))],
                    render: item => nameOf(config.users, originalOf(item).riskowner_id) || t('None') },
                { key: 'probability_id', label: t('Probability'), form: 'both', tab: assessmentSection, listHidden: true, type: 'select',
                    options: [{ value: '', label: t('Not assessed') }, ...config.probabilities.map(level => ({ value: String(level.id), label: level.name }))],
                    render: item => nameOf(config.probabilities, originalOf(item).probability_id) || t('Not assessed') },
                { key: 'consequence_id', label: t('Consequence'), form: 'both', tab: assessmentSection, listHidden: true, type: 'select',
                    options: [{ value: '', label: t('Not assessed') }, ...config.consequences.map(level => ({ value: String(level.id), label: level.name }))],
                    render: item => nameOf(config.consequences, originalOf(item).consequence_id) || t('Not assessed') },
                { key: 'assessment', label: t('Current risk assessment'), listHidden: true, form: 'none',
                    render: item => <RiskAssessmentMatrix risk={originalOf(item)} config={config} /> },
                { key: 'linked_actions', label: t('Planned activities'), listHidden: true, form: 'none',
                    render: item => {
                        const risk = originalOf(item);
                        const linked = actions.filter(item => item.risks.some(link => link.id === risk.id));
                        return linked.length ? <div className="d-flex flex-wrap gap-1">{linked.map(item => <Badge key={item.id} tone={item.completed_at ? 'ok' : 'info'}>{item.name}</Badge>)}</div> : t('None');
                    } },
                { key: 'note', label: t('Note'), form: 'both', tab: treatmentSection, listHidden: true, type: 'textarea',
                    render: item => <span className="text-break">{originalOf(item).note || t('None')}</span> },
        ],
        tableColumns: ['name', 'status', 'scenario', 'consequence', 'riskowner_id', 'probability_id', 'consequence_id', 'note'],
        detailSections: [], filters: [], newItemDefaults: {
            name: '', scenario: '', consequence: project.users.some(user => user.id === project.responsible_user_id) ? String(project.responsible_user_id) : '',
            probability_id: '', consequence_id: '', note: '',
        },
        permissions: {
            create: editable && project.access.update && !!config.canCreateRisk,
            update: item => {
                const risk = originalOf(item);
                return editable && project.access.update && risk.access.update && !risk.assessed_at;
            },
            delete: item => {
                const risk = originalOf(item);
                return editable && project.access.update && risk.access.delete;
            },
        },
        bulkActions: false, externallyManagedData: true,
        events: {
            onCreated: item => save(item),
            onUpdated: (item, previous) => save(item, originalOf(previous)),
            onDeleted: async item => {
                const risk = originalOf(item);
                await runTableOperation(run, () => remove('ProjectRisk', risk.id), 'Could not delete.');
            },
        },
    };
    return <Card><SectionTitle title={t('Risks')} /><TableModule config={tableConfig} data={data} controllerRef={controller} />
    </Card>;
}
