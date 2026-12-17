import React from 'react';
import { action, confirmAction, nameOf, t, type Configuration, type Project, type ProjectSummary, type Run } from './api';
import { AnnualWheel } from './AnnualWheel';
import { PersonalGantt } from './PersonalGantt';
import { Badge, Btn, Card, ExpandableDescription, Icon } from '../../components/ui';
import { ProjectTable } from './ProjectTable';
import type { ModuleController } from '../../components/table/helpers/types';

const projectDataSource = {
    baseUrl: '/api/v1/crud',
    model: 'Project',
    tableName: 'projects',
    sort: ['name'],
    allowedFilters: ['responsible_user_id', 'archive_filter', 'name_or_description'],
    fields: ['access', 'users', 'status', 'archived_at'],
};

export type ProjectVisualization = 'none' | 'gantt' | 'year-wheel';
type ProjectTableRow = ProjectSummary & Pick<Project, 'project_type_id'>;

export function ProjectListView({ config, projects, responsibleUsers, projectTypesLoaded, visualization, onVisualizationChange, loading, tableController, onOpenProject, refreshProjectSummaries, run }: {
    config: Configuration;
    projects: ProjectSummary[];
    responsibleUsers: { id: number; name: string }[];
    projectTypesLoaded: boolean;
    visualization: ProjectVisualization;
    onVisualizationChange: (visualization: ProjectVisualization) => void;
    loading: boolean;
    tableController: React.MutableRefObject<ModuleController | null>;
    onOpenProject: (id: number) => void;
    refreshProjectSummaries: () => void;
    run: Run;
}) {
    return <>
        <div className="d-flex justify-content-end mb-2">
            <div className="pm-visualization-buttons" role="group" aria-label={t('Project visualization')}>
                <Btn variant="ghost" aria-pressed={visualization === 'none'} onClick={() => onVisualizationChange('none')}>{t('No overview')}</Btn>
                <Btn variant="ghost" aria-pressed={visualization === 'gantt'} onClick={() => onVisualizationChange('gantt')}>{t('Gantt chart')}</Btn>
                <Btn variant="ghost" aria-pressed={visualization === 'year-wheel'} onClick={() => onVisualizationChange('year-wheel')}>{t('Year wheel')}</Btn>
            </div>
        </div>
        {visualization !== 'none' && loading && <p role="status">{t('Loading data…')}</p>}
        {visualization === 'gantt' && !loading && <PersonalGantt projects={projects} config={config} />}
        {visualization === 'year-wheel' && !loading && <AnnualWheel projects={projects} config={config} />}
        <div className="pm-project-list">
        <ProjectTable<ProjectTableRow> title={t('Projects')} rows={[]} dataSource={projectDataSource} controllerRef={tableController}
            searchKeys={['name', 'description']} defaultView="master-detail" subtitleKeys={['responsible_user_name', 'end_date']}
            filterPresets={[
               { label: t('My projects'), filters: { responsible_user_id: String(config.currentUserId) } },
               { label: t('Archived projects'), filters: { archive_filter: 'true' } }
            ]}
            filters={[
                { key: 'responsible_user_id', label: t('Responsible user'), options: responsibleUsers.map(user => ({ value: String(user.id), label: user.name })) },
                { key: 'archive_filter', label: t('Archived'), defaultValue: 'false', userSelectable: false, options: [{ value: 'false', label: t('No') }, { value: 'true', label: t('Yes') }] },
            ]}
            crud={{
                defaults: {
                    name: '', description: '', responsible_user_id: String(config.currentUserId),
                    start_date: new Date().toISOString().slice(0, 10), end_date: '', project_type_id: '',
                },
                permissions: {
                    create: config.canCreateProject && projectTypesLoaded,
                    update: project => project.access.update,
                    delete: project => !!project.archived_at && project.access.delete,
                },
                onCreated: refreshProjectSummaries,
                onUpdated: refreshProjectSummaries,
                onDeleted: refreshProjectSummaries,
                deleteDescription: () => t('The risks related to the project will also be deleted'),
            }}
            allTabLabel={t('Ongoing')}
            commands={[
                { label: t('Open'), onClick: item => onOpenProject(Number(item.id)) },
                { label: t('Archive project'), visible: item => item.access.update && !item.archived_at, onClick: item => confirmAction('By archiving this project, you claim that no more risk management is to be done regarding this project. Risks will not be re-opened for assessment.', () => { void run(() => action('Project', item.id, 'archive')); }, 'Archive project') },
                { label: t('Unarchive project'), visible: item => item.access.update && !!item.archived_at, onClick: item => confirmAction('By unarchiving this project, risk management will be continued.', () => { void run(() => action('Project', item.id, 'unarchive')); }, 'Unarchive project') },
            ]} columns={[
                { key: 'name', label: t('Name'), value: item => item.name, sortable: true, form: 'both', required: true, maxLength: 255 },
                { key: 'description', label: t('Description'), value: item => item.description, form: 'both', type: 'textarea', render: item => item.description && <ExpandableDescription text={item.description} className="pm-project-row-description text-break" /> },
                { key: 'responsible_user_name', label: t('Responsible user'), value: item => item.responsible_user_name ?? nameOf(config.users, item.responsible_user_id), sortable: true, type: 'person_name', form: 'none' },
                { key: 'responsible_user_id', label: t('Responsible user'), value: item => item.responsible_user_id === null ? '' : String(item.responsible_user_id), listHidden: true, tableHidden: true, form: 'both', type: 'select', required: true, optionsFor: draft => [
                    ...((draft.original?.users ?? draft.users) ?? config.users).map((user: { id: number; name: string }) => ({ value: String(user.id), label: user.name })),
                ] },
                { key: 'start_date', label: t('Start date'), value: item => item.start_date, sortable: true, tableHidden: true, form: 'both', type: 'date', required: true },
                { key: 'end_date', label: t('End date'), value: item => item.end_date, sortable: true, form: 'both', type: 'date' },
                { key: 'project_type_id', label: t('Project type'), value: item => item.project_type_id == null ? '' : String(item.project_type_id), listHidden: true, tableHidden: true, form: 'create', type: 'select', options: [{ value: '', label: t('None') }, ...config.projectTypes.map(type => ({ value: String(type.id), label: type.name }))] },
                { key: 'archived', label: t('Status'), value: item => item.archived_at ? t('Archived') : t('Ongoing'), tableHidden: true, type: 'status-badge', apiField: false },
                { key: 'archive_filter', label: t('Archived'), value: item => item.archived_at ? 'true' : 'false', listHidden: true, tableHidden: true, apiField: false },
            ]} />
        </div>
    </>;
}
