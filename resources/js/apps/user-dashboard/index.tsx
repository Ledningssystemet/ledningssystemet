import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Activity, CheckSquare, GitBranch } from 'lucide-react';
import { Tabs, type TabItem } from '../../components/tabs';
import { Badge, Btn, Card, GraphChart, Popup } from '../../components/ui';
import { t } from '../../lib/i18n';
import { TodoList } from '../../components/todo-list';
import { errorMessage } from '../projects/api';
import { isRequestAborted } from './requestErrors';
import { DashboardHeader } from './DashboardHeader';
import { Processes, initialProcess } from './Processes';
import type { Dashboard, Metric, PublishedChart, Status } from './types';
import './user-dashboard.css';

const sections = ['todos', 'objectives', 'performance', 'risks', 'processes'] as const;
type Section = typeof sections[number];
const emptyDashboard = (): Dashboard => ({ todos: [], objectives: [], performance: [], riskMatrix: null, processes: [] });
const initialLoaded = (): Record<Section, boolean> => ({ todos: false, objectives: false, performance: false, risks: false, processes: false });

function hasExpectedSectionResult(section: Section, result: Partial<Dashboard>): boolean {
    if (section !== 'risks') return Array.isArray(result[section]);
    const matrix = result.riskMatrix;
    return matrix !== null && typeof matrix === 'object'
        && Array.isArray(matrix.probabilities)
        && Array.isArray(matrix.consequences)
        && Array.isArray(matrix.cells);
}

function Todos({ data }: { data: Dashboard }) {
    const actionCategories = [t('Project activities'), t('Activities'), t('Control actions')];
    const categoryTone = (category: string): 'project' | 'activity' | 'control' | undefined => {
        if (category === t('Project activities')) return 'project';
        if (category === t('Activities')) return 'activity';
        if (category === t('Control actions')) return 'control';
        return undefined;
    };
    const statusCategories = [
        { id: t('Inventory'), title: t('Inventory') },
        { id: t('Assess and mitigate'), title: t('Assess and mitigate') },
        { id: t('Measure and improve'), title: t('Measure and improve') },
    ];
    const actionItems = data.todos.filter(item => actionCategories.includes(item.category));
    const statusItems = (category: string) => data.todos.filter(item => item.category === category);
    const statusTone = (level: Status['level']) => level === 'danger' ? 'bad' : level === 'warning' ? 'warn' : 'info';

    return <div className="dashboard-todo-layout">
        <TodoList className="dashboard-todo-list" title={t('This is waiting for you')} eyebrow={t('My to-do list')}
            items={actionItems.map(item => ({
                id: item.id, title: item.name, href: item.url, dueDate: item.due, count: item.count,
                subName: item.subName, subUrl: item.subUrl,
                tone: item.level, category: { id: item.category, label: item.category, tone: categoryTone(item.category) },
            }))} />
        <aside className="dashboard-status-cards" aria-label={t('Status overview')}>
            {data.objectives.length > 0 && <Card className="dashboard-status-card dashboard-goal-status-card">
                <p className="dashboard-card-eyebrow">{t('Goal status')}</p>
                <h2 className="ls-section-title">{t('How we are doing')}</h2>
                <ul className="dashboard-goal-list">
                    {data.objectives.map(objective => {
                        const progress = objective.progress;
                        const tone = objective.unacceptable ? 'bad' : objective.ontarget ? 'good' : objective.acceptable ? 'warning' : 'unknown';
                        return <li key={objective.id} className={`dashboard-goal-${tone}`}>
                            <div className="dashboard-goal-name-context">
                                <a className="dashboard-goal-name" href={`/measure/objectives?jtId[objectiveslist]=${objective.id}`}>
                                    <span className="dashboard-goal-dot" aria-hidden="true" />
                                    <span>{objective.name}</span>
                                </a>
                                <span className="dashboard-goal-department">{objective.departmentName ?? t('Company-wide')}</span>
                            </div>
                            {progress !== null && <strong className="dashboard-goal-progress">{progress}%</strong>}
                            {objective.metricProgress.length > 0 && <div className="dashboard-goal-bar" aria-label={t('Process metric progress')}>
                                <div className="dashboard-goal-bar-fill" style={{ width: `${progress ?? 0}%` }}>
                                    {objective.metricProgress.map((metric, index) => metric.progress > 0
                                        ? <span
                                            key={`${metric.name}-${index}`}
                                            className={`dashboard-goal-metric dashboard-goal-metric-${metric.tone}`}
                                            style={{ flexGrow: metric.progress, flexBasis: 0 }}
                                            title={`${metric.name}: ${metric.progress}%`} />
                                        : <span
                                            key={`${metric.name}-${index}`}
                                            className={`dashboard-goal-metric dashboard-goal-metric-zero dashboard-goal-metric-${metric.tone}`}
                                            title={`${metric.name}: 0%`} />)}
                                </div>
                            </div>}
                        </li>;
                    })}
                </ul>
            </Card>}
            {statusCategories.map(category => {
                const items = statusItems(category.id);
                return <Card key={category.id} className="dashboard-status-card">
                    <h2 className="dashboard-card-eyebrow">{category.title}</h2>
                    {items.length
                        ? <ul className="dashboard-status-list">
                            {items.map(item => <li key={item.id}>
                                <Badge tone={statusTone(item.level)}>{item.count}</Badge>
                                {item.url
                                    ? <a href={item.url}>{item.name}</a>
                                    : <span>{item.name}</span>}
                            </li>)}
                        </ul>
                        : <p className="dashboard-status-empty">{t('No status entries.')}</p>}
                </Card>;
            })}
        </aside>
    </div>;
}

function Performance({ metrics }: { metrics: Metric[] }) {
    return <div className="dashboard-performance-grid">
        {metrics.map(metric => {
            const chartData = {
                labels: metric.reports.map(report => report.date.slice(0, 10)),
                datasets: [{
                    label: metric.name,
                    data: metric.reports.map(report => report.value),
                    borderColor: '#16869a',
                    backgroundColor: '#d9eff0aa',
                    borderWidth: 2,
                    pointRadius: 2.5,
                    pointHoverRadius: 3,
                    pointBackgroundColor: '#16869a',
                    pointBorderColor: '#fff',
                    fill: true,
                    tension: 0.3,
                }],
            };
            const lastReport = metric.lastReport;
            const formattedValue = lastReport && metric.quantitative
                ? new Intl.NumberFormat(undefined, {
                    minimumFractionDigits: metric.precision,
                    maximumFractionDigits: metric.precision,
                }).format(lastReport.value)
                : null;

            return <Card key={metric.id} className="dashboard-kpi-card">
                <div className="dashboard-kpi-heading">
                    <span className="material-symbols-rounded dashboard-kpi-icon" aria-hidden="true">monitoring</span>
                    <div className="dashboard-kpi-title">
                        <div>{metric.name}</div>
                        <div className="dashboard-kpi-context">
                            {metric.departmentName ?? t('Company-wide')}
                            {metric.processName && <> · {t('Process')} {metric.processName}</>}
                        </div>
                    </div>
                </div>
                {!lastReport
                    ? <div className="dashboard-kpi-empty">{t('No reports available')}</div>
                    : metric.quantitative
                        ? <>
                            <div className="dashboard-kpi-value">{formattedValue} {metric.unit}</div>
                            <GraphChart
                                type="line"
                                height={72}
                                ariaLabel={`${metric.name} ${t('Process metric trend')}`}
                                data={chartData}
                                options={{
                                    plugins: { legend: { display: false } },
                                    scales: { x: { display: false }, y: { display: false } },
                                }}
                            />
                        </>
                        : <div className="dashboard-kpi-value dashboard-kpi-comment">{lastReport.comment}</div>}
                {lastReport && <div className="dashboard-kpi-footer">
                    <span>{t('Last report')} {lastReport.date.slice(0, 10)}</span>
                    <span className="material-symbols-rounded" aria-hidden="true">chevron_right</span>
                </div>}
            </Card>;
        })}
    </div>;
}

export function UserDashboard({ userId, userName }: { userId: number; userName?: string }) {
    const [now, setNow] = useState(() => new Date());
    const [data, setData] = useState<Dashboard>(emptyDashboard);
    const [loaded, setLoaded] = useState(initialLoaded);
    const [retrying, setRetrying] = useState(initialLoaded);
    const [chart, setChart] = useState<PublishedChart | null>(null);
    const [errors, setErrors] = useState<Partial<Record<Section, string>>>({});
    const [errorPopupOpen, setErrorPopupOpen] = useState(false);
    const [active, setActive] = useState('todos');
    const loadSectionRef = React.useRef<((section: Section, signal: AbortSignal) => Promise<void>) | null>(null);
    const controllerRef = React.useRef<AbortController | null>(null);
    const sectionLabels: Record<Section, string> = {
        todos: t('To-do'),
        objectives: t('My objectives'),
        performance: t('Performance'),
        risks: t('Risk matrix'),
        processes: t('Our processes'),
    };

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        controllerRef.current = controller;
        const abortOnPageHide = () => controller.abort();
        window.addEventListener('pagehide', abortOnPageHide);
        setData(emptyDashboard());
        setLoaded(initialLoaded());
        setRetrying(initialLoaded());
        setChart(null);
        setErrors({});
        setErrorPopupOpen(false);
        setActive('todos');
        const loadSection = async (section: Section, signal: AbortSignal) => {
            try {
                const { data: result } = await axios.get<Partial<Dashboard>>(`/api/v1/crud/User/${userId}/dashboard`, {
                    params: { section }, signal,
                });
                if (signal.aborted) return;
                if (!hasExpectedSectionResult(section, result)) {
                    throw new Error(t('Unexpected API response'));
                }
                setData(current => ({ ...current, ...result }));
                if (section === 'processes' && Array.isArray(result.processes)) {
                    const process = initialProcess(result.processes);
                    if (process) {
                        const response = await axios.get<PublishedChart>(`/api/v1/crud/Process/${process.id}/publishedChart`, { signal });
                        if (signal.aborted) return;
                        setChart(response.data);
                    }
                }
                setErrors(current => {
                    const next = { ...current };
                    delete next[section];
                    return next;
                });
            } catch (error) {
                if (isRequestAborted(error, signal)) return;
                setErrors(current => ({ ...current, [section]: errorMessage(error) }));
                setErrorPopupOpen(true);
            } finally {
                if (!signal.aborted) {
                    setLoaded(current => ({ ...current, [section]: true }));
                    setRetrying(current => ({ ...current, [section]: false }));
                }
            }
        };
        loadSectionRef.current = loadSection;
        void Promise.all(sections.map(section => loadSection(section, controller.signal)));
        return () => {
            window.removeEventListener('pagehide', abortOnPageHide);
            controller.abort();
            if (controllerRef.current === controller) controllerRef.current = null;
            loadSectionRef.current = null;
        };
    }, [userId]);

    const retryFailedSections = () => {
        const failedSections = sections.filter(section => errors[section]);
        const signal = controllerRef.current?.signal;
        if (!failedSections.length || !signal || signal.aborted || !loadSectionRef.current) return;
        setErrorPopupOpen(false);
        setErrors(current => {
            const next = { ...current };
            failedSections.forEach(section => { delete next[section]; });
            return next;
        });
        setRetrying(current => {
            const next = { ...current };
            failedSections.forEach(section => { next[section] = true; });
            return next;
        });
        void Promise.all(failedSections.map(section => loadSectionRef.current?.(section, signal)));
    };

    const items: TabItem[] = [
        ...(!loaded.todos || data.todos.length > 0 ? [{
            value: 'todos', label: sectionLabels.todos, icon: CheckSquare, content: <Todos data={data} />,
        }] : []),
        ...(loaded.performance && data.performance.length > 0 ? [{
            value: 'performance', label: sectionLabels.performance, icon: Activity,
            content: <Performance metrics={data.performance} />,
        }] : []),
        ...(loaded.processes && chart ? [{
            value: 'processes', label: sectionLabels.processes, icon: GitBranch,
            content: <Processes processes={data.processes} initialChart={chart} onChartChange={setChart} />,
        }] : []),
    ];
    const available = items.map(item => item.value).join(',');
    useEffect(() => {
        const values = available ? available.split(',') : [];
        setActive(current => values.includes(current) ? current : values[0] ?? '');
    }, [available]);

    const loading = sections.some(section => !loaded[section] || retrying[section]);
    const completedSections = sections.filter(section => loaded[section] && !retrying[section]).length;
    const errorSections = sections.filter(section => errors[section]);
    const showLoadStatus = loading || errorSections.length > 0;
    return <div className="user-dashboard">
        {showLoadStatus && <div className="dashboard-load-progress">
            {loading && <p className="dashboard-loading" role="status">{t('Loading...')}</p>}
            <div className="dashboard-load-progress-track" role="progressbar"
                aria-label={t('Loading...')} aria-valuemin={0} aria-valuemax={sections.length}
                aria-valuenow={completedSections}>
                <div className="dashboard-load-progress-value"
                    style={{ width: `${completedSections / sections.length * 100}%` }} />
            </div>
        </div>}
        <Popup title={t('Error')} trigger={null} open={errorPopupOpen} onOpenChange={setErrorPopupOpen}>
            {errorSections.map(section => <div key={section} role="alert" className="alert alert-danger mb-3">
                <p>{sectionLabels[section]}: {errors[section]}</p>
                <Btn variant="outline" onClick={retryFailedSections}>{t('Retry')}</Btn>
            </div>)}
        </Popup>
        <DashboardHeader data={data} userName={userName} todosReady={loaded.todos && !errors.todos}
            risksReady={loaded.risks && !errors.risks} now={now} />
        <Tabs className="dashboard-tabs" label={t('My dashboard')} items={items} value={active} onValueChange={setActive} />
        {!loading && !Object.keys(errors).length && !available && <Card><p className="mb-0">{t('There is nothing to show on your dashboard.')}</p></Card>}
    </div>;
}
