import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import TouchModule from 'diagram-js/lib/navigation/touch';
import NavigatedViewer from '../../bpmneditor/bpmn-js/lib/NavigatedViewer';
import { Btn, Card, ExpandableDescription, Label, Popup, SectionTitle } from '../../components/ui';
import { t } from '../../lib/i18n';
import { errorMessage } from '../projects/api';
import { isRequestAborted } from './requestErrors';
import type { DescribedObject, Process, PublishedChart } from './types';
import './user-dashboard.css';

type DiagramElement = { id: string; type: string; businessObject?: { name?: string } };
type Canvas = { zoom: (mode: string) => void; addMarker: (id: string, marker: string) => void };
type ZoomScroll = { stepZoom: (delta: number) => void };
type ElementRegistry = { getAll: () => DiagramElement[] };

export function initialProcess(processes: Process[]): Process | undefined {
    const requested = Number(new URLSearchParams(window.location.search).get('process'));
    return processes.find(process => process.id === requested) ?? startProcess(processes) ?? processes[0];
}

function startProcess(processes: Process[]): Process | undefined {
    return [...processes].filter(process => process.isstartprocess)
        .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))[0];
}

function descriptionFor(chart: PublishedChart, element: DiagramElement): DescribedObject | undefined {
    const objects = element.type === 'bpmn:Task' ? chart.activities
        : element.type === 'bpmn:DataObjectReference' ? chart.informationtypes
        : element.type === 'bpmn:DataStoreReference' ? chart.assets : [];
    return objects.find(object => object.name === element.businessObject?.name && object.description);
}

function safeHref(value: string): string | undefined {
    const url = new URL(value, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
}

function Chart({ chart, processes, showDetails, onSelect }: {
    chart: PublishedChart; processes: Process[]; showDetails: boolean; onSelect: (id: number) => void;
}) {
    const container = useRef<HTMLDivElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState<DescribedObject | null>(null);
    const [loading, setLoading] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const canvasRef = useRef<Canvas | null>(null);
    const zoomScrollRef = useRef<ZoomScroll | null>(null);

    useEffect(() => {
        setError(null);
        setInfo(null);
        if (!container.current || !chart.xml) return;
        const viewer = new NavigatedViewer({ container: container.current, additionalModules: [TouchModule] });
        let disposed = false;
        setLoading(true);
        viewer.on('element.click', ({ element }: { element: DiagramElement }) => {
            if (element.type === 'bpmn:SubProcess') {
                const process = processes.find(process => process.name === element.businessObject?.name);
                if (process) onSelect(process.id);
            } else {
                setInfo(descriptionFor(chart, element) ?? null);
            }
        });
        viewer.importXML(chart.xml).then(() => {
            if (disposed) return;
            const canvas = viewer.get<Canvas>('canvas');
            canvasRef.current = canvas;
            zoomScrollRef.current = viewer.get<ZoomScroll>('zoomScroll');
            viewer.get<ElementRegistry>('elementRegistry').getAll().forEach(element => {
                if (descriptionFor(chart, element)) canvas.addMarker(element.id, 'dashboard-has-info');
            });
            canvas.zoom('fit-viewport');
            setLoading(false);
        }).catch(error => {
            if (!disposed) {
                setError(errorMessage(error));
                setLoading(false);
            }
        });
        const resize = new ResizeObserver(() => {
            if (!disposed) viewer.get<Canvas>('canvas').zoom('fit-viewport');
        });
        resize.observe(container.current);
        return () => {
            disposed = true;
            resize.disconnect();
            canvasRef.current = null;
            zoomScrollRef.current = null;
            viewer.destroy();
        };
    }, [chart, processes, onSelect, attempt]);

    return <>
        {!chart.xml && <p role="status">{t('This process has no published process chart.')}</p>}
        {loading && <p role="status">{t('Loading...')}</p>}
        {error && <div role="alert" className="alert alert-danger">
            {error} <Btn variant="outline" onClick={() => setAttempt(value => value + 1)}>{t('Retry')}</Btn>
        </div>}
        {chart.xml && !error && !loading && <div className="dashboard-process-chart-toolbar">
            <p className="dashboard-process-navigation-help">{t('Use the mouse wheel to zoom and drag to move the process chart.')}</p>
            <div className="dashboard-process-chart-controls" role="group" aria-label={t('Process chart controls')}>
                <Btn variant="outline" aria-label={t('Zoom out')} title={t('Zoom out')}
                    onClick={() => zoomScrollRef.current?.stepZoom(-0.2)}>-</Btn>
                <Btn variant="outline" aria-label={t('Zoom in')} title={t('Zoom in')}
                    onClick={() => zoomScrollRef.current?.stepZoom(0.2)}>+</Btn>
                <Btn variant="outline" aria-label={t('Fit chart to view')} title={t('Fit chart to view')}
                    onClick={() => canvasRef.current?.zoom('fit-viewport')}>{t('Fit')}</Btn>
            </div>
        </div>}
        <div ref={container} className={`dashboard-process-chart ${showDetails ? '' : 'dashboard-hide-details'}`}
            style={{ display: chart.xml && !error ? 'block' : 'none' }} aria-label={t('Process chart')} />
        <Popup title={info?.name ?? ''} trigger={null} open={Boolean(info)} onOpenChange={open => { if (!open) setInfo(null); }}>
            <p style={{ whiteSpace: 'pre-wrap' }}>{info?.description}</p>
        </Popup>
    </>;
}

export function Processes({ processes, initialChart, onChartChange }: {
    processes: Process[]; initialChart: PublishedChart; onChartChange: (chart: PublishedChart) => void;
}) {
    const [selectedId, setSelectedId] = useState(initialChart.id);
    const [chart, setChart] = useState(initialChart);
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [expanded, setExpanded] = useState(false);
    const [showDetails, setShowDetails] = useState(() => localStorage.getItem('user-dashboard-process-details') === 'true');
    const selected = processes.find(process => process.id === selectedId);
    const start = startProcess(processes);
    const loading = selectedId !== chart.id;

    useEffect(() => {
        setError(null);
        if (selectedId === chart.id) return;
        const controller = new AbortController();
        axios.get<PublishedChart>(`/api/v1/crud/Process/${selectedId}/publishedChart`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) {
                    setChart(data);
                    onChartChange(data);
                }
            })
            .catch(error => { if (!isRequestAborted(error, controller.signal)) setError(errorMessage(error)); });
        return () => controller.abort();
    }, [selectedId, chart.id, attempt, onChartChange]);
    useEffect(() => {
        const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false); };
        window.addEventListener('keydown', escape);
        return () => window.removeEventListener('keydown', escape);
    }, []);

    const departments = Array.from(new Set(processes.map(process => process.department)));
    return <div className={`dashboard-process-workspace ${expanded ? 'dashboard-process-expanded' : ''}`}>
        <Card className="dashboard-process-controls">
            <SectionTitle title={t('Our processes')} action={
                <div className="d-flex flex-wrap gap-2">
                    <Btn variant="outline" disabled={!start || selectedId === start.id} onClick={() => {
                        if (start) setSelectedId(start.id);
                    }}>{t('Go to start process')}</Btn>
                    <Btn variant="outline" onClick={() => setExpanded(value => !value)}>
                        {t(expanded ? 'Exit full screen' : 'Full screen')}
                    </Btn>
                </div>
            } />
            <div className="dashboard-process-toolbar">
                <Label text={t('Select process')}>
                    <select className="form-select ls-field" value={selectedId} onChange={event => setSelectedId(Number(event.target.value))}>
                        {departments.map(department => <optgroup key={department ?? ''} label={department ?? t('None')}>
                            {processes.filter(process => process.department === department).map(process => <option key={process.id} value={process.id}>{process.name}</option>)}
                        </optgroup>)}
                    </select>
                </Label>
                <div className="dashboard-process-options">
                    <label className="form-check">
                        <input className="form-check-input" type="checkbox" checked={showDetails} onChange={event => {
                            setShowDetails(event.target.checked);
                            localStorage.setItem('user-dashboard-process-details', String(event.target.checked));
                        }} />
                        <span className="form-check-label">{t('Show details')}</span>
                    </label>
                    {selected?.canEdit && <a className="ls-button ls-button-outline" href={`/inventory/processedit/${selectedId}`}>{t('Edit process chart')}</a>}
                </div>
            </div>
        </Card>
        {error ? <Card><div role="alert" className="alert alert-danger mb-0">
            {error} <Btn variant="outline" onClick={() => setAttempt(value => value + 1)}>{t('Retry')}</Btn>
        </div></Card> : loading ? <Card><p className="mb-0" role="status">{t('Loading...')}</p></Card> : <Card className="dashboard-process-content">
            <div className="dashboard-process-chart-heading">
                <h3>{selected?.name}</h3>
            </div>
            {chart.description && <div className="dashboard-process-description">
                <ExpandableDescription text={chart.description} />
            </div>}
            <Chart chart={chart} processes={processes} showDetails={showDetails} onSelect={setSelectedId} />
            {chart.documents.length > 0 && <section className="dashboard-process-related">
                <h3 className="ls-section-title">{t('Documents')}</h3>
                {chart.documents.map(document => <div key={document.id}><a href={`/api/v1/LibraryDocument/${document.id}/download`} title={document.description ?? undefined}>{document.name}</a></div>)}
            </section>}
            {chart.links.length > 0 && <section className="dashboard-process-related">
                <h3 className="ls-section-title">{t('Links')}</h3>
                {chart.links.map(link => <div key={link.id}><a href={safeHref(link.url)} target={link.blank ? '_blank' : undefined} rel={link.blank ? 'noopener noreferrer' : undefined} title={link.description ?? undefined}>{link.name}</a></div>)}
            </section>}
        </Card>}
    </div>;
}
