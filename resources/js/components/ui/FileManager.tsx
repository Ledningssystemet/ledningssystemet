import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { t } from '../../lib/i18n';
import { TableModule } from '../table/TableModule';
import type { Item, ModuleConfig, ModuleController } from '../table/helpers/types';
import { Btn, Card, Icon, SectionTitle } from './index';
import { Dropzone } from './Dropzone';

type ManagedFile = {
    id: number;
    name: string;
    description: string | null;
    filename: string;
    created_by: string;
    created_at_pretty: string;
    access: { update: boolean; delete: boolean };
};

export type FileManagerProps = {
    objectType: string;
    objectId: number;
    writable: boolean;
    editableName?: boolean;
};

const base = '/api/v1/items/File';

function errorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data;
        if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
        if (typeof data?.message === 'string' && data.message) return data.message;
    }
    return error instanceof Error ? error.message : t('Could not fetch data');
}

export function FileManager({ objectType, objectId, writable, editableName = false }: FileManagerProps) {
    return <FileManagerContent key={JSON.stringify([objectType, objectId, writable, editableName])} objectType={objectType} objectId={objectId} writable={writable} editableName={editableName} />;
}

function FileManagerContent({ objectType, objectId, writable, editableName = false }: FileManagerProps) {
    const [files, setFiles] = useState<ManagedFile[]>([]);
    const [revision, setRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const controller = useRef<ModuleController | null>(null);
    const rows = useMemo<Item[]>(() => files.map(file => ({ ...file, id: String(file.id) })), [files]);

    useEffect(() => {
        const request = new AbortController();
        setLoading(true);
        setError(null);
        axios.get(base, { params: { object_type: objectType, object_id: objectId }, signal: request.signal })
            .then(({ data }) => {
                if (request.signal.aborted) return;
                if (Array.isArray(data)) setFiles(data);
                else if (data && typeof data === 'object' && Object.keys(data).every(key => /^\d+$/.test(key))) setFiles(Object.values(data));
                else throw new Error(t('Unexpected API response'));
            })
            .catch(error => { if (!axios.isCancel(error)) setError(errorMessage(error)); })
            .finally(() => { if (!request.signal.aborted) setLoading(false); });
        return () => request.abort();
    }, [objectType, objectId, revision]);
    useEffect(() => { controller.current?.reload(rows); }, [rows]);

    const config: ModuleConfig = {
        listTitle: t('Files'), titleKey: 'filename', subtitleKeys: [], defaultView: 'table', editMode: 'popup',
        perPage: 10, persistState: false, externallyManagedData: true, bulkActions: false,
        searchKeys: ['filename', 'name', 'description'], detailSections: [], filters: [], newItemDefaults: {},
        columns: [
            { key: 'filename', label: t('Name'), sortable: true, form: 'none',
                render: file => <>{file.filename}{file.name !== file.filename && <span className="d-block text-muted small">{file.name}</span>}</> },
            { key: 'name', label: t('Name'), form: editableName ? 'edit' : 'none', listHidden: true },
            { key: 'description', label: t('Description'), type: 'textarea', form: 'edit' },
            { key: 'created_at_pretty', label: t('Created'), sortable: true, form: 'none' },
            { key: 'created_by', label: t('Created by'), sortable: true, form: 'none' },
            { key: 'download', label: t('Download'), form: 'none', render: file =>
                <a className="ls-button ls-button-outline" href={`${base}/${encodeURIComponent(file.id)}/download`}><Icon name="download" />{t('Download')}</a> },
        ],
        tableColumns: ['filename', 'description', 'created_at_pretty', 'created_by', 'download'],
        permissions: {
            create: false,
            update: file => writable && !!file.access?.update,
            delete: file => writable && !!file.access?.delete,
        },
        events: {
            onUpdated: async file => {
                try {
                    await axios.patch(`${base}/${encodeURIComponent(file.id)}`, {
                        description: file.description,
                        ...(editableName ? { name: file.name } : {}),
                    });
                    setRevision(value => value + 1);
                } catch (error) { throw new Error(errorMessage(error)); }
            },
            onDeleted: async file => {
                try {
                    await axios.delete(`${base}/${encodeURIComponent(file.id)}`);
                    setRevision(value => value + 1);
                } catch (error) { throw new Error(errorMessage(error)); }
            },
        },
    };

    return <Card><SectionTitle title={t('Files')} />
        {error && <div className="alert alert-danger" role="alert">{error} <Btn variant="outline" onClick={() => setRevision(value => value + 1)}>{t('Retry')}</Btn></div>}
        {writable && <div className="mb-3"><Dropzone errorMessage={errorMessage}
            onUpload={(file, signal) => {
                const data = new FormData();
                data.append('object_type', objectType);
                data.append('object_id', String(objectId));
                data.append('file', file);
                return axios.post(base, data, { signal });
            }} onUploaded={() => setRevision(value => value + 1)} /></div>}
        {loading && <p role="status">{t('Loading data…')}</p>}
        <div hidden={loading || !!error}><TableModule config={config} data={rows} controllerRef={controller} /></div>
    </Card>;
}
