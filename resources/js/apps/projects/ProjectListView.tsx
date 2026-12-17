import React from 'react';
import { action, confirmAction, t, type Configuration, type ProjectSummary, type Run } from './api';
import { AnnualWheel } from './AnnualWheel';
import { PersonalGantt } from './PersonalGantt';
import { Btn, ExpandableDescription } from '../../components/ui';
import { TableModule } from '../../components/table/TableModule';
import type { ModuleConfig, ModuleController } from '../../components/table/helpers/types';

const projectDataSource = {
    baseUrl: '/api/v1/crud',
    model: 'Project',
    tableName: 'projects',
    sort: ['name'],
    allowedFilters: ['responsible_user_id', 'archive_filter', 'name_or_description'],
    fields: ['access', 'users', 'status', 'archived_at'],
};

export type ProjectVisualization = 'none' | 'gantt' | 'year-wheel';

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
    const tableConfig: ModuleConfig = {
        dataSource: projectDataSource,
        listTitle: t('Projects'), titleKey: 'name', subtitleKeys: ['responsible_user_name', 'end_date'],
        defaultView: 'master-detail', editMode: 'popup', perPage: 10, persistState: false,
        searchKeys: ['name', 'description'],
        filterPresets: [
            { label: t('My projects'), filters: { responsible_user_id: String(config.currentUserId) } },
            { label: t('Archived projects'), filters: { archive_filter: 'true' } },
        ],
        filters: [
            { key: 'responsible_user_id', label: t('Responsible user'), options: responsibleUsers.map(user => ({ value: String(user.id), label: user.name })) },
            { key: 'archive_filter', label: t('Archived'), defaultValue: 'false', userSelectable: false, options: [{ value: 'false', label: t('No') }, { value: 'true', label: t('Yes') }] },
        ],
        columns: [
            { key: 'name', label: t('Name'), sortable: true, form: 'both', required: true, maxLength: 255 },
            { key: 'description', label: t('Description'), form: 'both', type: 'textarea', render: item => item.description && <ExpandableDescription text={item.description} className="pm-project-row-description text-break" /> },
            { key: 'responsible_user_name', label: t('Responsible user'), sortable: true, type: 'person_name', form: 'none' },
            { key: 'responsible_user_id', label: t('Responsible user'), listHidden: true, form: 'both', type: 'select', required: true, optionsFor: draft => [
                ...((draft.original?.users ?? draft.users) ?? config.users).map((user: { id: number; name: string }) => ({ value: String(user.id), label: user.name })),
            ] },
            { key: 'start_date', label: t('Start date'), sortable: true, listHidden: true, form: 'both', type: 'date', required: true },
            { key: 'end_date', label: t('End date'), sortable: true, form: 'both', type: 'date' },
            { key: 'project_type_id', label: t('Project type'), listHidden: true, form: 'create', type: 'select', options: [{ value: '', label: t('None') }, ...config.projectTypes.map(type => ({ value: String(type.id), label: type.name }))] },
            { key: 'archived', label: t('Status'), type: 'status-badge', apiField: false, value: item => item.archived_at ? t('Archived') : t('Ongoing') },
            { key: 'archive_filter', label: t('Archived'), listHidden: true, apiField: false, value: item => item.archived_at ? 'true' : 'false' },
        ],
        tableColumns: ['name', 'description', 'responsible_user_name', 'end_date'],
        detailSections: [], allTabLabel: t('Ongoing'), newItemDefaults: {
            name: '', description: '', responsible_user_id: String(config.currentUserId),
            start_date: new Date().toISOString().slice(0, 10), end_date: '', project_type_id: '',
        },
        permissions: {
            create: config.canCreateProject && projectTypesLoaded,
            update: item => item.access.update,
            delete: item => !!item.archived_at && item.access.delete,
        },
        bulkActions: false, externallyManagedData: true,
        deleteDescription: () => t('The risks related to the project will also be deleted'),
        events: {
            onCreated: refreshProjectSummaries,
            onUpdated: refreshProjectSummaries,
            onDeleted: refreshProjectSummaries,
        },
        rowCommands: [
            { label: t('Open'), onClick: item => onOpenProject(Number(item.id)) },
            { label: t('Archive project'), visible: item => item.access.update && !item.archived_at, onClick: item => confirmAction('By archiving this project, you claim that no more risk management is to be done regarding this project. Risks will not be re-opened for assessment.', () => { void run(() => action('Project', Number(item.id), 'archive')); }, 'Archive project') },
            { label: t('Unarchive project'), visible: item => item.access.update && !!item.archived_at, onClick: item => confirmAction('By unarchiving this project, risk management will be continued.', () => { void run(() => action('Project', Number(item.id), 'unarchive')); }, 'Unarchive project') },
        ],
    };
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
        <TableModule config={tableConfig} data={[]} controllerRef={tableController} />
        </div>
    </>;
}
