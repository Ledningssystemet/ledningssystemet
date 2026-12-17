import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { collection, configuration, confirmAction, errorMessage, item, projectActivityTabLink, projectList, projectMeetingLink, projectTypes as loadProjectTypes, t, type Action, type Configuration, type Option, type Project, type ProjectBootstrap, type ProjectPermissions, type ProjectSummary, type Risk, type Run, type WorkPackage } from './api';
import { ProjectHeader } from './Views';
import { Btn } from '../../components/ui';
import type { ModuleController } from '../../components/table/helpers/types';
import { ProjectDetailView } from './ProjectDetailView';
import { ProjectListView, type ProjectVisualization } from './ProjectListView';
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
    const [loading, setLoading] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const detailProjectRef = useRef<number | null>(null);
    const loadedDetailProjectRef = useRef<number | null>(null);
    const [busy, setBusy] = useState(false);
    const busyRef = useRef(false);
    const [error, setError] = useState<string | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [revision, setRevision] = useState(0);
    const [workPackages, setWorkPackages] = useState<WorkPackage[]>([]);
    const hasInitialConfig = 'riskMappings' in initialConfig;
    const [detailConfig, setDetailConfig] = useState<Configuration | null>(hasInitialConfig ? initialConfig : null);
    const [projectTypeOptions, setProjectTypeOptions] = useState<Option[]>(hasInitialConfig ? initialConfig.projectTypes : []);
    const [projectTypesLoaded, setProjectTypesLoaded] = useState(hasInitialConfig);
    const [projectTypesError, setProjectTypesError] = useState<string | null>(null);
    const [projectTypesAttempt, setProjectTypesAttempt] = useState(0);
    const [configError, setConfigError] = useState<string | null>(null);
    const [configAttempt, setConfigAttempt] = useState(0);
    const [meetingLink, setMeetingLink] = useState(initialLink);
    const [visualization, setVisualization] = useState<ProjectVisualization>('none');
    const onMeetingLinkOpened = useCallback(() => setMeetingLink(null), []);
    const meetingDirty = useRef(false);
    const tableController = useRef<ModuleController | null>(null);
    const onMeetingDirty = useCallback((dirty: boolean) => {
        meetingDirty.current = dirty;
        onDirty?.(dirty);
    }, [onDirty]);
    const navigate = (operation: () => void) => {
        if (meetingDirty.current) confirmAction('Discard unsaved meeting changes?', () => { onMeetingDirty(false); operation(); }, 'Unsaved changes');
        else operation();
    };
    const responsibleUsers = (bootstrap?.users ?? detailConfig?.users ?? [])
        .map(user => ({ id: user.id, name: user.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    const config: Configuration = {
        ...initialConfig,
        ...(detailConfig ?? {}),
        users: detailConfig?.users ?? bootstrap?.users ?? responsibleUsers,
        projectTypes: projectTypeOptions,
        riskOwners: detailConfig?.riskOwners ?? [],
        controls: detailConfig?.controls ?? [],
        probabilities: detailConfig?.probabilities ?? [],
        consequences: detailConfig?.consequences ?? [],
        riskMappings: detailConfig?.riskMappings ?? [],
        canReadRisks: true, canCreateRisk: true,
        canReadActions: true, canCreateAction: true,
        canReadWorkPackages: true, canCreateWorkPackage: true,
    };

    useEffect(() => {
        if (!initialConfig.canCreateProject || projectTypesLoaded) return;
        const controller = new AbortController();
        setProjectTypesError(null);
        loadProjectTypes(controller.signal)
            .then(result => {
                if (controller.signal.aborted) return;
                setProjectTypeOptions(result);
                setProjectTypesLoaded(true);
            })
            .catch(error => { if (!axios.isCancel(error)) setProjectTypesError(errorMessage(error)); });
        return () => controller.abort();
    }, [initialConfig.canCreateProject, projectTypesLoaded, projectTypesAttempt]);

    useEffect(() => {
        if (!selectedId || detailConfig) return;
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
    }, [selectedId, detailConfig, initialConfig, bootstrap, configAttempt]);

    useEffect(() => {
        if (visualization === 'none' || selectedId !== null) return;
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        projectList(controller.signal).then(items => {
            if (!controller.signal.aborted) setProjects(items);
        }).catch(error => { if (!axios.isCancel(error)) setError(errorMessage(error)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [visualization, selectedId]);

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

    const refreshProjectSummaries = () => {
        if (visualization === 'none' || selectedId !== null) return;
        projectList().then(setProjects).catch(error => setError(errorMessage(error)));
    };

    const refresh = async () => {
        setError(null);
        try {
            if (visualization !== 'none' && selectedId === null) {
                setLoading(true);
                setProjects(await projectList());
                setLoading(false);
            }
            tableController.current?.reload();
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
            tableController.current?.reload();
            if (visualization !== 'none' && selectedId === null) setProjects(await projectList());
        } catch (error) {
            setError(`${t('Changes saved, but the view could not be refreshed.')} ${errorMessage(error)}`);
        } finally {
            setRevision(value => value + 1);
            busyRef.current = false;
            setBusy(false);
        }
        return true;
    };
    const project = projectDetail?.id === selectedId ? projectDetail : null;
    const openProject = (id: number) => {
        if (Number.isSafeInteger(id) && id > 0) {
            setSelectedId(id);
            setTab('overview');
        }
    };
    return <div className="projects-module">
        <fieldset disabled={busy} className="border-0 p-0 m-0">
            <ProjectHeader project={project ?? undefined} showBack={selectedId !== null} config={config} tab={tab}
                onBack={() => navigate(() => { setSelectedId(null); setTab('overview'); })}
                onTab={next => { if (next !== tab) navigate(() => setTab(next)); }} />
            <div className="pm-body">
                {error && <div className="alert alert-danger" role="alert">{error} <Btn variant="outline" disabled={busy} onClick={() => void refresh()}>{t('Retry')}</Btn></div>}
                {projectTypesError && <div className="alert alert-danger" role="alert">{projectTypesError} <Btn variant="outline" onClick={() => setProjectTypesAttempt(value => value + 1)}>{t('Retry')}</Btn></div>}
                {selectedId && configError && <div className="alert alert-danger" role="alert">{configError} <Btn variant="outline" onClick={() => setConfigAttempt(value => value + 1)}>{t('Retry')}</Btn></div>}
                {busy && <div className="text-muted mb-3" role="status">{t('Saving…')}</div>}
                {selectedId
                    ? <ProjectDetailView project={project} config={config} tab={tab} detailLoading={detailLoading} detailError={detailError}
                        detailConfig={detailConfig} configError={configError} risks={risks} actions={actions} workPackages={workPackages} run={run}
                        onRetry={() => setRevision(value => value + 1)} onMeetingDirty={onMeetingDirty} meetingLink={meetingLink}
                        onMeetingLinkOpened={onMeetingLinkOpened}
                        onActivityChanged={activity => setActions(previous => previous.some(item => item.id === activity.id)
                            ? previous.map(item => item.id === activity.id ? activity : item) : [...previous, activity])} />
                    : <ProjectListView config={config} projects={projects} responsibleUsers={responsibleUsers} projectTypesLoaded={projectTypesLoaded}
                        visualization={visualization} onVisualizationChange={setVisualization} loading={loading}
                        tableController={tableController} onOpenProject={openProject} refreshProjectSummaries={refreshProjectSummaries} run={run} />}
            </div>
        </fieldset>
    </div>;
}
