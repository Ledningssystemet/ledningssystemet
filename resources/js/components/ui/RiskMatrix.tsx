import React from 'react';
import { t } from '../../lib/i18n';
import './risk-matrix.css';

export type RiskMatrixAxis = { id: string | number; name: string };
export type RiskMatrixCell = {
    probabilityId: string | number;
    consequenceId: string | number;
    level?: string;
    color?: string;
    count?: number;
    href?: string;
};
export type RiskMatrixProps = {
    probabilities: RiskMatrixAxis[];
    consequences: RiskMatrixAxis[];
    cells: RiskMatrixCell[];
    selected?: { probabilityId: string | number; consequenceId: string | number } | null;
    onSelect?: (cell: RiskMatrixCell) => void;
    showAxisLabels?: boolean;
    showHeaders?: boolean;
    label?: string;
};

export function RiskMatrix({ probabilities, consequences, cells, selected, onSelect, showAxisLabels = true, showHeaders = false, label = t('Risk matrix') }: RiskMatrixProps) {
    return <div className="ls-risk-matrix-layout">
        {showAxisLabels && <div className="ls-risk-matrix-y">{t('Probability')} →</div>}
        <div className="ls-risk-matrix-content">
            <div className="ls-risk-matrix" role="group" aria-label={label}
                style={{ gridTemplateColumns: `repeat(${Math.max(consequences.length + (showHeaders ? 1 : 0), 1)}, minmax(0, 1fr))` }}>
                {showHeaders && <><span />{consequences.map(consequence => <span className="ls-risk-matrix-header" key={`header-${consequence.id}`}>{consequence.name}</span>)}</>}
                {probabilities.flatMap(probability => [
                    ...(showHeaders ? [<span className="ls-risk-matrix-header" key={`header-${probability.id}`}>{probability.name}</span>] : []),
                    ...consequences.map(consequence => {
                        const cell = cells.find(item => item.probabilityId === probability.id && item.consequenceId === consequence.id)
                            ?? { probabilityId: probability.id, consequenceId: consequence.id };
                        const active = selected?.probabilityId === probability.id && selected.consequenceId === consequence.id;
                        const description = `${probability.name} / ${consequence.name}${cell.level ? ` · ${cell.level}` : ''}${cell.count !== undefined ? `: ${cell.count}` : ''}${active ? ` · ${t('Selected')}` : ''}`;
                        const color = cell.color && /^[0-9a-f]{6}$/i.test(cell.color) ? `color-mix(in srgb, #${cell.color} 25%, white)` : '#f3f5f7';
                        const contents = <>{cell.count ? cell.count : ''}{active && <span aria-hidden="true">×</span>}</>;
                        const props = { className: 'ls-risk-matrix-cell', style: { backgroundColor: color }, title: description, 'aria-label': description };
                        if (cell.href) return <a key={`${probability.id}-${consequence.id}`} {...props} href={cell.href}>{contents}</a>;
                        if (onSelect) return <button key={`${probability.id}-${consequence.id}`} {...props} type="button" aria-pressed={active} onClick={() => onSelect(cell)}>{contents}</button>;
                        return <div key={`${probability.id}-${consequence.id}`} {...props} role="img">{contents}</div>;
                    }),
                ])}
            </div>
            {showAxisLabels && <div className="ls-risk-matrix-x">{t('Consequence')} →</div>}
        </div>
    </div>;
}
