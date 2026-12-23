import React, { useSyncExternalStore } from 'react';
import { t } from '../../lib/i18n';
import tracker from './tracker';
import './request-progress.css';

export function RequestProgress() {
    const { active, writes, total, completed } = useSyncExternalStore(
        tracker.subscribe, tracker.getSnapshot, tracker.getSnapshot,
    );
    if (!total) return null;

    return <div className="ls-request-progress">
        <div className={`ls-request-progress-track${active && !completed ? ' ls-request-progress-waiting' : ''}`} role="progressbar"
            aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
            <div className="ls-request-progress-value" style={{ width: `${completed / total * 100}%` }} />
        </div>
    </div>;
}
