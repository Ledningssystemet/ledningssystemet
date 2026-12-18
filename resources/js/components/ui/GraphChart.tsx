import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
// @ts-ignore
import './ui.css';

export type GraphBubblePoint = {
    x: number;
    y: number;
    r: number;
    label?: string;
    count?: number;
};

type GraphChartBaseProps = {
    height?: number;
    className?: string;
    ariaLabel?: string;
};

type LineGraphChartProps = GraphChartBaseProps & {
    type: 'line';
    data: ChartData<'line'>;
    options?: ChartOptions<'line'>;
};

type BubbleGraphChartProps = GraphChartBaseProps & {
    type: 'bubble';
    data: ChartData<'bubble', GraphBubblePoint[]>;
    options?: ChartOptions<'bubble'>;
};

export type GraphChartProps = LineGraphChartProps | BubbleGraphChartProps;

function bubbleTooltipLabel(context: TooltipItem<'bubble'>): string {
    const point = context.raw;
    if (typeof point === 'object' && point !== null && 'label' in point && typeof point.label === 'string') {
        if ('count' in point && typeof point.count === 'number') {
            return `${point.label}: ${point.count}`;
        }

        return point.label;
    }

    return context.formattedValue;
}

export function GraphChart(props: GraphChartProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }

        if (props.type === 'line') {
            const chart = new Chart(canvas, {
                type: 'line',
                data: props.data,
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    ...props.options,
                },
            });

            return () => chart.destroy();
        }

        const chart = new Chart(canvas, {
            type: 'bubble',
            data: props.data,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                ...props.options,
                plugins: {
                    ...props.options?.plugins,
                    tooltip: {
                        ...props.options?.plugins?.tooltip,
                        callbacks: {
                            ...props.options?.plugins?.tooltip?.callbacks,
                            label: props.options?.plugins?.tooltip?.callbacks?.label ?? bubbleTooltipLabel,
                        },
                    },
                },
            },
        });

        return () => chart.destroy();
    }, [props]);

    return <div className={`ls-graph-chart ${props.className || ''}`} style={{ height: props.height ?? 400 }}>
        <canvas ref={canvasRef} role="img" aria-label={props.ariaLabel} />
    </div>;
}
