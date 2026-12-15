import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { action, canWriteProject, collection, configuration, confirmAction, create, errorMessage, item, nameOf, projectActivityTabLink, projectList, projectMeetingLink, remove, runTableOperation, t, update, type Action, type Configuration, type Project, type ProjectBootstrap, type ProjectPermissions, type ProjectSummary, type Risk, type Run, type WorkPackage } from './api';
import { Overview, ProjectHeader, Risks, Team } from './Views';
import { ProjectActions } from './ActionPlanPicker';
import { WorkPackages } from './WorkPackages';
import { Gantt } from './Gantt';
import { PersonalGantt } from './PersonalGantt';
import { AnnualWheel } from './AnnualWheel';
import { Meetings } from './Meetings';
import { ProjectFiles } from './ProjectFiles';
import { Badge, Btn, Card, ExpandableDescription, Icon, Label, Options, SectionTitle, Select } from '../../components/ui';
import { ProjectTable } from './ProjectTable';
// @ts-ignore
import './projects.css';

export function Projects(permissions: ProjectPermissions) {
    return <ProjectsView config={permissions} />;
}

export function ProjectsView({ config: initialConfig, onDirty }: { config: Configuration | (ProjectPermissions & ProjectBootstrap) | ProjectPermissions; onDirty?: (dirty: boolean) => void }) {
    const bootstrap = 'accessGroups' in initialConfig ? initialConfig : window.projectBootstrap;
    const initialSearch = typeof window !== 'undefined' ? window.location?.search ?? '' : '';
    const initialLink = projectMeetingLink(initialSearch);
    const initialActivityProjectId = projectActivityTabLink(initialSearch);
    const [projects, setProjects] = useState<ProjectSummary[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(() => initialLink?.projectId ?? initialActivityProjectId);
    const [projectDetail, setProjectDetail] = useState<Project | null>(null);
    const [risks, setRisks] = useState<Risk[]>([]);
    const [actions, setActions] = useState<Action[]>([]);
    const [tab, setTab] = useState(initialLink ? 'meetings' : initialActivityProjectId ? 'actions' : 'overview');
    const [responsible, setResponsible] = useState('');
    const [archived, setArchived] = useState(false);
    const [mine, setMine] = useState(false);
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const detailProjectRef = useRef<number | null>(null);
    const loadedDetailProjectRef = useRef<number | null>(null);
    const [busy, setBusy] = useState(false);
    const busyRef = useRef(false);
    const [error, setError] = useState<string | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [revision, setRevision] = useState(0);
    const [workPackages, setWorkPackages] = useState<WorkPackage[]>([]);
    const [detailConfig, setDetailConfig] = useState<Configuration | null>('riskMappings' in initialConfig ? initialConfig : null);
    const [configError, setConfigError] = useState<string | null>(null);
    const [configAttempt, setConfigAttempt] = useState(0);
    const [meetingLink, setMeetingLink] = useState(initialLink);
    const [visualization, setVisualization] = useState('none');
    const onMeetingLinkOpened = useCallback(() => setMeetingLink(null), []);
    const meetingDirty = useRef(false);
    const onMeetingDirty = useCallback((dirty: boolean) => {
        meetingDirty.current = dirty;
        onDirty?.(dirty);
    }, [onDirty]);
    const navigate = (operation: () => void) => {
        if (meetingDirty.current) confirmAction('Discard unsaved meeting changes?', () => { onMeetingDirty(false); operation(); }, 'Unsaved changes');
        else operation();
    };
    const responsibleUsers = Array.from(new Map(projects
        .flatMap(project => project.responsible_user_id !== null && project.responsible_user_name
            ? [[project.responsible_user_id, { id: project.responsible_user_id, name: project.responsible_user_name }] as const]
            : [])).values())
        .sort((a, b) => a.name.localeCompare(b.name));
    const config: Configuration = {
        ...initialConfig,
        ...(detailConfig ?? {}),
        users: detailConfig?.users ?? bootstrap?.users ?? responsibleUsers,
        projectTypes: detailConfig?.projectTypes ?? [],
        riskOwners: detailConfig?.riskOwners ?? [],
        controls: detailConfig?.controls ?? [],
        probabilities: detailConfig?.probabilities ?? [],
        consequences: detailConfig?.consequences ?? [],
        riskMappings: detailConfig?.riskMappings ?? [],
        canReadRisks: true, canCreateRisk: true,
        canReadActions: true, canCreateAction: true,
        canReadWorkPackages: true, canCreateWorkPackage: true,
    };

    const needsConfig = !!selectedId || initialConfig.canCreateProject || projects.some(project => project.access.update);
    useEffect(() => {
        if (!needsConfig || detailConfig) return;
        const controller = new AbortController();
        setConfigError(null);
        if (!bootstrap) {
            setConfigError(t('The page could not be loaded.'));
            return () => controller.abort();
        }
        configuration(initialConfig, bootstrap, controller.signal)
            .then(result => { if (!controller.signal.aborted) setDetailConfig(result); })
            .catch(error => { if (!axios.isCancel(error)) setConfigError(errorMessage(error)); });
        return () => controller.abort();
    }, [needsConfig, detailConfig, initialConfig, bootstrap, configAttempt]);

    const reload = useCallback(async (signal?: AbortSignal) => {
        const items = await projectList(signal);
        setProjects(items);
        setSelectedId(id => id && items.some(item => item.id === id) ? id : null);
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        reload(controller.signal).catch(error => { if (!axios.isCancel(error)) setError(errorMessage(error)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [reload]);

    useEffect(() => {
        if (!loading && meetingLink && !projects.some(project => project.id === meetingLink.projectId)) {
            setError(t('The mentioned project is no longer available'));
        }
    }, [loading, projects, meetingLink]);

    useEffect(() => {
        const controller = new AbortController();
        const projectChanged = detailProjectRef.current !== selectedId;
        if (projectChanged) {
            setRisks([]);
            setActions([]);
            setWorkPackages([]);
            setProjectDetail(null);
            detailProjectRef.current = selectedId;
        }
        setDetailError(null);
        if (!selectedId) {
            setDetailLoading(false);
            return () => controller.abort();
        }
        const showInitialLoading = loadedDetailProjectRef.current !== selectedId;
        if (showInitialLoading) setDetailLoading(true);
        Promise.all([
            item<Project>('Project', selectedId, controller.signal),
            config.canReadRisks ? collection<Risk>('ProjectRisk', { 'filter[project_id]': selectedId }, controller.signal) : Promise.resolve([]),
            config.canReadActions ? collection<Action>('ProjectActivity', { 'filter[project_id]': selectedId, sort: 'due' }, controller.signal) : Promise.resolve([]),
            config.canReadWorkPackages ? collection<WorkPackage>('ProjectWorkPackage', { 'filter[project_id]': selectedId, sort: 'start_date,name,id' }, controller.signal) : Promise.resolve([]),
        ]).then(([projectItem, riskItems, actionItems, packageItems]) => {
            if (controller.signal.aborted) return;
            setProjectDetail(projectItem);
            setRisks(riskItems);
            setActions(actionItems);
            setWorkPackages(packageItems);
            loadedDetailProjectRef.current = selectedId;
        }).catch(error => { if (!axios.isCancel(error)) setDetailError(errorMessage(error)); })
            .finally(() => { if (!controller.signal.aborted && showInitialLoading) setDetailLoading(false); });
        return () => controller.abort();
    }, [selectedId, revision, config.canReadRisks, config.canReadActions, config.canReadWorkPackages]);

    const refresh = async () => {
        setLoading(true);
        setError(null);
        try {
            await reload();
            setRevision(value => value + 1);
        } catch (error) {
            setError(errorMessage(error));
        } finally {
            setLoading(false);
        }
    };
    const run: Run = async operation => {
        if (busyRef.current) return false;
        busyRef.current = true;
        setBusy(true);
        setError(null);
        try {
            await operation();
        } catch (error) {
            setError(errorMessage(error));
            busyRef.current = false;
            setBusy(false);
            return false;
        }
        try {
            await reload();
        } catch (error) {
            setError(`${t('Changes saved, but the view could not be refreshed.')} ${errorMessage(error)}`);
        } finally {
            setRevision(value => value + 1);
            busyRef.current = false;
            setBusy(false);
        }
        return true;
    };
    const selectedProject = projects.find(item => item.id === selectedId);
    const project = projectDetail?.id === selectedId ? {
        ...projectDetail,
        archived_at: selectedProject ? selectedProject.archived_at : projectDetail.archived_at,
        users: selectedProject?.users ?? projectDetail.users,
        access: {
            ...projectDetail.access,
            write: selectedProject ? canWriteProject(selectedProject, config.currentUserId) : false,
        },
    } : null;
    const headerProject = project ?? projects.find(item => item.id === selectedId);
    const visible = projects.filter(item => (archived || !item.archived_at)
        && (!mine || item.responsible_user_id === config.currentUserId)
        && (!responsible || item.responsible_user_id === Number(responsible)));
    return <div className="projects-module">
        <fieldset disabled={busy} className="border-0 p-0 m-0">
            <ProjectHeader project={headerProject} projects={projects} config={config} tab={tab} loading={loading || detailLoading} onSelect={id => navigate(() => { setSelectedId(id); setTab('overview'); })} onTab={next => { if (next !== tab) navigate(() => setTab(next)); }} />
            <div className="pm-body">
                {error && <div className="alert alert-danger" role="alert">{error} <Btn variant="outline" disabled={busy} onClick={() => void refresh()}>{t('Retry')}</Btn></div>}
                {needsConfig && configError && <div className="alert alert-danger" role="alert">{configError} <Btn variant="outline" onClick={() => setConfigAttempt(value => value + 1)}>{t('Retry')}</Btn></div>}
                {busy && <div className="text-muted mb-3" role="status">{t('Saving…')}</div>}
                {loading ? <p role="status">{t('Loading data…')}</p> : selectedId ? <>
                {(detailLoading || (!project && !detailError) || (!detailConfig && !configError)) && <p role="status">{t('Loading data…')}</p>}
                {detailError && <div className="alert alert-danger" role="alert">{detailError} <Btn variant="outline" onClick={() => setRevision(value => value + 1)}>{t('Retry')}</Btn></div>}
                {project && detailConfig && !detailLoading && !detailError && <div>
                    {tab === 'overview' && <Overview project={project} risks={risks} actions={actions} config={config} />}
                    {tab === 'risks' && <Risks key={project.id} project={project} risks={risks} actions={actions} config={config} run={run} />}
                    {tab === 'actions' && <ProjectActions key={project.id} project={project} actions={actions} risks={risks} workPackages={workPackages} config={config} run={run} />}
                    {tab === 'work-packages' && config.canReadWorkPackages && <WorkPackages key={project.id} project={project} workPackages={workPackages} actions={actions} config={config} run={run} />}
                    {tab === 'gantt' && (config.canReadWorkPackages || config.canReadActions) && <Gantt project={project} workPackages={workPackages} actions={actions} config={config} />}
                    {tab === 'meetings' && <Meetings key={project.id} project={project} config={config} onDirty={onMeetingDirty}
                        initialLink={meetingLink?.projectId === project.id ? meetingLink : null} onLinkOpened={onMeetingLinkOpened}
                        onActivityChanged={activity => setActions(previous => previous.some(item => item.id === activity.id)
                            ? previous.map(item => item.id === activity.id ? activity : item) : [...previous, activity])} />}
                    {tab === 'team' && <Team key={project.id} project={project} config={config} run={run} />}
                    {tab === 'files' && <ProjectFiles key={project.id} project={project} />}
                </div>}
                </> : <>
                <div className="d-flex justify-content-end mb-2">
                    <div className="pm-visualization-buttons" role="group" aria-label={t('Project visualization')}>
                        <Btn variant="ghost" aria-pressed={visualization === 'none'} onClick={() => setVisualization('none')}>{t('No overview')}</Btn>
                        <Btn variant="ghost" aria-pressed={visualization === 'gantt'} onClick={() => setVisualization('gantt')}>{t('Gantt chart')}</Btn>
                        <Btn variant="ghost" aria-pressed={visualization === 'year-wheel'} onClick={() => setVisualization('year-wheel')}>{t('Year wheel')}</Btn>
                    </div>
                </div>
                {visualization === 'gantt' && <PersonalGantt projects={projects} config={config} />}
                {visualization === 'year-wheel' && <AnnualWheel projects={projects} config={config} />}
                <Card className="pm-project-list">
                    <div className="pm-list-toolbar">
                        <div className="pm-eyebrow">{t('Overview')}</div>
                        <SectionTitle title={t('Projects')} />
                        {needsConfig && !detailConfig && !configError && <p role="status">{t('Loading data…')}</p>}
                        <div className="row mt-3">
                            <div className="col-md-6"><Label text={t('Responsible user')}><Select value={responsible} onChange={event => setResponsible(event.target.value)}><option value="">{t('Show all')}</option><Options empty={false} items={config.users.filter(user => projects.some(item => item.responsible_user_id === user.id))} /></Select></Label></div>
                        </div>
                        <div className="pm-list-toggles">
                            <label><input className="form-check-input me-2" type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />{t('Show archived')}</label>
                            <label><input className="form-check-input me-2" type="checkbox" checked={mine} onChange={event => setMine(event.target.checked)} />{t('Show only my projects')}</label>
                        </div>
                    </div>
                    <ProjectTable title={t('Projects')} rows={visible} searchKeys={['name', 'description']} defaultView="master-detail"
                        crud={{
                            defaults: {
                                name: '', description: '', responsible_user_id: String(config.currentUserId),
                                start_date: new Date().toISOString().slice(0, 10), end_date: '', project_type_id: 'none',
                            },
                            permissions: {
                                create: config.canCreateProject && !!detailConfig,
                                update: project => !!detailConfig && project.access.update,
                                delete: project => !!project.archived_at && project.access.delete,
                            },
                            onCreated: async draft => {
                                const payload = {
                                    name: draft.name.trim(),
                                    description: draft.description,
                                    start_date: draft.start_date,
                                    end_date: draft.end_date || null,
                                    responsible_user_id: Number(draft.responsible_user_id) || null,
                                    project_type_id: Number(draft.project_type_id) || null,
                                };
                                await runTableOperation(run, () => create('Project', payload), 'Could not save.');
                            },
                            onUpdated: async (draft, previous) => {
                                const payload = {
                                    name: draft.name.trim(), description: draft.description,
                                    start_date: draft.start_date, end_date: draft.end_date || null,
                                    responsible_user_id: Number(draft.responsible_user_id) || null,
                                };
                                await runTableOperation(run, () => update('Project', previous.id, payload), 'Could not save.');
                            },
                            onDeleted: async project => runTableOperation(run, () => remove('Project', project.id), 'Could not save.'),
                            deleteDescription: () => t('The risks related to the project will also be deleted'),
                        }}
                        commands={[
                            { label: t('Open'), onClick: item => { const id = Number(item.id); if (Number.isSafeInteger(id) && id > 0) { setSelectedId(id); setTab('overview'); } } },
                            { label: t('Archive project'), visible: item => item.access.update && !item.archived_at, onClick: item => confirmAction('By archiving this project, you claim that no more risk management is to be done regarding this project. Risks will not be re-opened for assessment.', () => { void run(() => action('Project', item.id, 'archive')); }, 'Archive project') },
                            { label: t('Unarchive project'), visible: item => item.access.update && !!item.archived_at, onClick: item => confirmAction('By unarchiving this project, risk management will be continued.', () => { void run(() => action('Project', item.id, 'unarchive')); }, 'Unarchive project') },
                        ]} columns={[
                        { key: 'name', label: t('Name'), value: item => item.name, sortable: true, form: 'both', required: true, maxLength: 255, render: item => <button className="pm-project-link" type="button" onClick={() => { const id = Number(item.id); if (Number.isSafeInteger(id) && id > 0) { setSelectedId(id); setTab('overview'); } }}>{item.name}<Icon name="arrow_forward" /></button> },
                        { key: 'description', label: t('Description'), value: item => item.description, form: 'both', type: 'textarea', render: item => item.description && <ExpandableDescription text={item.description} className="pm-project-row-description text-break" /> },
                        { key: 'responsible_user_name', label: t('Responsible user'), value: item => item.responsible_user_name ?? nameOf(config.users, item.responsible_user_id), sortable: true },
                        { key: 'responsible_user_id', label: t('Responsible user'), value: item => item.responsible_user_id === null ? 'none' : String(item.responsible_user_id), listHidden: true, tableHidden: true, form: 'both', type: 'select', optionsFor: draft => [
                            { value: 'none', label: t('None') },
                            ...(draft.original ? draft.original.users : config.users).map((user: { id: number; name: string }) => ({ value: String(user.id), label: user.name })),
                        ] },
                        { key: 'start_date', label: t('Start date'), value: item => item.start_date, sortable: true, form: 'both', type: 'date', required: true },
                        { key: 'end_date', label: t('End date'), value: item => item.end_date, sortable: true, form: 'both', type: 'date' },
                        { key: 'project_type_id', label: t('Project type'), value: () => 'none', listHidden: true, tableHidden: true, form: 'create', type: 'select', options: [{ value: 'none', label: t('None') }, ...config.projectTypes.map(type => ({ value: String(type.id), label: type.name }))] },
                        { key: 'archived', label: t('Status'), value: item => item.archived_at ? t('Archived') : '', render: item => item.archived_at && <Badge>{t('Archived')}</Badge> },
                        { key: 'risk', label: t('Risk level'), value: item => item.maxrisklevel?.name ?? '', render: item => item.maxrisklevel && <span className="ls-badge" style={{ backgroundColor: `color-mix(in srgb, #${item.maxrisklevel.color} 25%, white)` }}>{item.maxrisklevel.name}</span> },
                    ]} />
                </Card>
                </>}
            </div>
        </fieldset>
    </div>;
}
