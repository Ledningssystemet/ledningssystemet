import React from 'react';
import { dateValue, nameOf, t, type Configuration, type ProjectSummary } from './api';
import { Btn, ExpandableDescription } from '../../components/ui';
import { CalendarDays, ChartGantt, FolderOpen, LayoutDashboard, ListChecks, PanelsTopLeft, TriangleAlert, Users } from 'lucide-react';
import { Tabs, type TabItem } from '../../components/tabs';

export function ProjectHeader({ project, showBack, config, tab, onBack, onTab }: {
    project?: ProjectSummary; config: Configuration; tab: string;
    showBack: boolean; onBack: () => void; onTab: (tab: string) => void;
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
        <div className="pm-header-main">
            <div className="pm-header-copy">
                {showBack && <Btn variant="outline" className="mb-4" onClick={onBack}>{t('All projects')}</Btn>}
                <h1 className="pm-project-title">{project?.name ?? t('Projects')}</h1>
                {project && <div className="pm-header-meta">{nameOf(config.users, project.responsible_user_id)} · {dateValue(project.start_date)}{project.end_date && ` – ${dateValue(project.end_date)}`}{project.archived_at && <> · {t('Archived')}</>}</div>}
                {project?.description && <ExpandableDescription text={project.description} className="pm-project-row-description text-break" />}
            </div>
        </div>
        {project && <Tabs items={tabs} label={t('Project')} value={tab} onValueChange={onTab} className="mx-3 sm:mx-7" />}
    </header>;
}