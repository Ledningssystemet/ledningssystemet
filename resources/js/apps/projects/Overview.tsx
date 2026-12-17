import React from 'react';
import { dateValue, nameOf, t, type Action, type Configuration, type Project, type Risk } from './api';
import { Badge, Card, Icon, RiskMatrix, SectionTitle } from '../../components/ui';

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
