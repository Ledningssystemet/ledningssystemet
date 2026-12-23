import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { RequestProgress } from '../request-progress/index.jsx';

const GhgCalculator = lazy(() =>
    import('../../apps/ghgcalculator/index.jsx').then(module => ({ default: module.GhgCalculator }))
);
const AuthApp = lazy(() =>
    import('../../apps/auth/AuthApp.jsx').then(module => ({ default: module.AuthApp }))
);
const Projects = lazy(() =>
    import('../../apps/projects/index.tsx').then(module => ({ default: module.Projects }))
);
const UserDashboard = lazy(() =>
    import('../../apps/user-dashboard/index.tsx').then(module => ({ default: module.UserDashboard }))
);
const UserPreferences = lazy(() =>
    import('../../apps/user-preferences/index.jsx').then(module => ({ default: module.UserPreferences }))
);
const ProjectMentions = lazy(() =>
    import('../../apps/projects/ProjectMentions.tsx').then(module => ({ default: module.ProjectMentions }))
);
const TableModule = lazy(() =>
    import('../table/TableModule.tsx').then(module => ({ default: module.TableModule }))
);
const SystemSettingsForm = lazy(() =>
    import('../../apps/systemadmin/SystemSettingsForm.tsx').then(module => ({ default: module.SystemSettingsForm }))
);
const AppRouter = lazy(() => import('../../router/index.jsx'));
const GraphChart = lazy(() =>
    import('../ui/GraphChart.tsx').then(module => ({ default: module.GraphChart }))
);

const registry = {
    'ghg-calculator': GhgCalculator,
    'auth-app': AuthApp,
    'projects-module': Projects,
    'user-dashboard': UserDashboard,
    'user-preferences': UserPreferences,
    'project-mentions': ProjectMentions,
    'table-module': TableModule,
    'system-settings-form': SystemSettingsForm,
    'app-router': AppRouter,
    'graph-chart': GraphChart,
    'request-progress': RequestProgress,
};

/**
 * Allows consumers (e.g. the proprietary customer application) to register
 * additional custom-element tags to React components. Must be called before
 * the 'DOMContentLoaded' event fires, i.e. during module import.
 */
export function registerComponent(tag, Component) {
    registry[tag] = Component;
}

window.mountTableModule = function (container, props) {
    const root = ReactDOM.createRoot(container);
    root.render(
        <React.StrictMode>
            <Suspense fallback={null}>
                <TableModule {...props} />
            </Suspense>
        </React.StrictMode>
    );
    return () => root.unmount();
};

const graphRoots = new WeakMap();

window.mountGraphChart = function (container, props) {
    window.unmountGraphChart(container);
    const root = ReactDOM.createRoot(container);
    graphRoots.set(container, root);
    root.render(
        <React.StrictMode>
            <Suspense fallback={null}>
                <GraphChart {...props} />
            </Suspense>
        </React.StrictMode>
    );
    return () => {
        if (graphRoots.get(container) === root) {
            root.unmount();
            graphRoots.delete(container);
        }
    };
};

window.unmountGraphChart = function (container) {
    const root = graphRoots.get(container);
    if (root) {
        root.unmount();
        graphRoots.delete(container);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    Object.entries(registry).forEach(([tag, Component]) => {
        document.querySelectorAll(tag).forEach(el => {
            const props = el.dataset.props ? JSON.parse(el.dataset.props) : {};
            if (tag === 'crud-module' && el.dataset.configDataset && !props.configDataset) {
                props.configDataset = el.dataset.configDataset;
            }
            ReactDOM.createRoot(el).render(
                <React.StrictMode>
                    <Suspense fallback={null}>
                        <Component {...props} />
                    </Suspense>
                </React.StrictMode>
            );
        });
    });
});
