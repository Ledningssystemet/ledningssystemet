import React, { useEffect } from 'react';
import axios from 'axios';
import {
    createBrowserRouter, isRouteErrorResponse, Outlet, RouterProvider, useLocation, useNavigation, useRouteError,
} from 'react-router-dom';
import { t } from '../lib/i18n';
import ErrorPage from '../components/errorpage';
import PageLoading from '../components/pageloading';

const pagePaths = new Set(['/app/projects', '/app/ghgcalculator', '/app/compliance-evaluations', '/app/documentlibrary']);

async function loadPermissions({ request }) {
    try {
        const response = await axios.get('/api/v1/permissions', {
            signal: request.signal,
            headers: { Accept: 'application/json' },
        });
        const data = response.data;
        if (!Array.isArray(data?.permissions) || !Number.isSafeInteger(data?.currentUserId)
            || !data?.models || typeof data.models !== 'object' || Array.isArray(data.models)
            || typeof data?.modules?.processes !== 'boolean' || typeof data?.modules?.finding !== 'boolean') {
            throw new Error(t('The page could not be loaded.'));
        }
        if (!window.projectBootstrap || !Array.isArray(window.projectBootstrap.users)
            || !Array.isArray(window.projectBootstrap.accessGroups)) {
            throw new Error(t('The page could not be loaded.'));
        }
        return { ...data, projectBootstrap: window.projectBootstrap };
    } catch (error) {
        if (axios.isAxiosError(error) && error.response) {
            throw new Response(error.response.data?.message || t('The page could not be loaded.'), {
                status: error.response.status,
            });
        }
        throw error;
    }
}

function PageError() {
    const error = useRouteError();
    const notFound = isRouteErrorResponse(error) && error.status === 404;
    const message = isRouteErrorResponse(error)
        ? `${error.status}: ${error.data}`
        : error instanceof Error ? error.message : t('An unexpected error occurred.');

    return <ErrorPage
        errorType={notFound ? 'pageNotFound' : 'pageLoadError'}
        title={notFound ? t('Page not found') : t('The page could not be loaded.')}
        text={notFound ? t('The link may be incorrect or the page may have moved.') : message}
        homeLabel={t('Go to homepage')}
        retryLabel={t('Retry')}
    />;
}

function AppLayout() {
    const location = useLocation();
    const navigation = useNavigation();

    useEffect(() => {
        document.querySelectorAll('.sidebar .nav-link:not(.nav-group-toggle)').forEach(link => {
            const active = new URL(link.href, window.location.href).pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '');
            link.classList.toggle('active', active);
            if (active) {
                const group = link.closest('.nav-group');
                group?.querySelector('.nav-group-toggle')?.classList.remove('collapsed');
                group?.querySelector('.nav-group-items')?.classList.add('show');
            }
        });
    }, [location.pathname]);

    return <div aria-busy={navigation.state !== 'idle'}>
        {navigation.state !== 'idle' && <PageLoading />}
        <Outlet />
    </div>;
}

function createAppRouter() {
    return createBrowserRouter([{
        id: 'app-root',
        Component: AppLayout,
        loader: loadPermissions,
        shouldRevalidate: () => false,
        ErrorBoundary: PageError,
        HydrateFallback: PageLoading,
        children: [
            {
                path: 'projects',
                lazy: () => import('./ProjectsPage.jsx'),
                ErrorBoundary: PageError,
            },
            {
                path: 'ghgcalculator',
                lazy: () => import('./GhgCalculatorPage.jsx'),
                ErrorBoundary: PageError,
            },
            {
                path: 'compliance-evaluations/:id?',
                lazy: () => import('./ComplianceEvaluationsPage.jsx'),
                ErrorBoundary: PageError,
            },
            {
                path: 'documentlibrary/:documentId?',
                lazy: () => import('../apps/documentlibrary/index.tsx').then(module => ({ Component: module.DocumentLibrary })),
                ErrorBoundary: PageError,
            },
            {
                path: '*',
                loader: () => { throw new Response(t('Not found'), { status: 404 }); },
                ErrorBoundary: PageError,
            },
        ],
    }], { basename: '/app' });
}

const router = createAppRouter();

export default function AppRouter() {
    useEffect(() => {
        const navigate = event => {
            if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
            if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
            const url = new URL(link.href, window.location.href);
            const path = url.pathname.replace(/\/$/, '');
            if (url.origin !== window.location.origin || (!pagePaths.has(path)
                && !/^\/app\/compliance-evaluations\/\d+$/.test(path)
                && !/^\/app\/documentlibrary\/\d+$/.test(path))) return;
            event.preventDefault();
            void router.navigate(`${url.pathname.slice('/app'.length)}${url.search}${url.hash}`);
        };
        document.addEventListener('click', navigate);
        return () => document.removeEventListener('click', navigate);
    }, [router]);

    return <RouterProvider router={router} />;
}
