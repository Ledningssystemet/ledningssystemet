import React from 'react';
import { t, type Action, type Configuration, type Project, type ProjectMeetingLink, type Risk, type Run, type WorkPackage } from './api';
import { Overview } from './Overview';
import { Risks } from './Risks';
import { Team } from './Team';
import { ProjectActions } from './Activities';
import { WorkPackages } from './WorkPackages';
import { Gantt } from './Gantt';
import { Meetings } from './Meetings';
import { ProjectFiles } from './ProjectFiles';
import { Btn } from '../../components/ui';

export function ProjectDetailView({ project, config, tab, detailLoading, detailError, detailConfig, configError, risks, actions, workPackages, run, onRetry, onMeetingDirty, meetingLink, onMeetingLinkOpened, onActivityChanged }: {
    project: Project | null;
    config: Configuration;
    tab: string;
    detailLoading: boolean;
    detailError: string | null;
    detailConfig: Configuration | null;
    configError: string | null;
    risks: Risk[];
    actions: Action[];
    workPackages: WorkPackage[];
    run: Run;
    onRetry: () => void;
    onMeetingDirty: (dirty: boolean) => void;
    meetingLink: ProjectMeetingLink | null;
    onMeetingLinkOpened: () => void;
    onActivityChanged: (activity: Action) => void;
}) {
    return <>
        {(detailLoading || (!project && !detailError) || (!detailConfig && !configError)) && <p role="status">{t('Loading data…')}</p>}
        {detailError && <div className="alert alert-danger" role="alert">{detailError} <Btn variant="outline" onClick={onRetry}>{t('Retry')}</Btn></div>}
        {project && detailConfig && !detailLoading && !detailError && <div>
            {tab === 'overview' && <Overview project={project} risks={risks} actions={actions} config={config} />}
            {tab === 'risks' && <Risks key={project.id} project={project} risks={risks} actions={actions} config={config} run={run} />}
            {tab === 'actions' && <ProjectActions key={project.id} project={project} actions={actions} risks={risks} workPackages={workPackages} config={config} run={run} />}
            {tab === 'work-packages' && config.canReadWorkPackages && <WorkPackages key={project.id} project={project} workPackages={workPackages} actions={actions} config={config} run={run} />}
            {tab === 'gantt' && (config.canReadWorkPackages || config.canReadActions) && <Gantt project={project} workPackages={workPackages} actions={actions} config={config} />}
            {tab === 'meetings' && <Meetings key={project.id} project={project} config={config} onDirty={onMeetingDirty}
                initialLink={meetingLink?.projectId === project.id ? meetingLink : null} onLinkOpened={onMeetingLinkOpened}
                onActivityChanged={onActivityChanged} />}
            {tab === 'team' && <Team key={project.id} project={project} config={config} run={run} />}
            {tab === 'files' && <ProjectFiles key={project.id} project={project} />}
        </div>}
    </>;
}
