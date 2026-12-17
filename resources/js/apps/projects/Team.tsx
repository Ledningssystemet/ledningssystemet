import React, { useEffect, useMemo, useRef } from 'react';
import { action, runTableOperation, t, type Configuration, type Project, type Run } from './api';
import { Badge, Card, SectionTitle } from '../../components/ui';
import { TableModule } from '../../components/table/TableModule';
import type { Item, ModuleConfig, ModuleController } from '../../components/table/helpers/types';

export function Team({ project, config, run }: { project: Project; config: Configuration; run: Run }) {
    const participants = project.users.map(user => ({ ...user, responsible: user.id === project.responsible_user_id }));
    const controller = useRef<ModuleController | null>(null);
    const data = useMemo<Item[]>(() => participants.map(user => ({
        name: user.name,
        role: t(user.responsible ? 'Responsible user' : 'Participant'),
        user_id: '',
        readonly: String(user.readonly),
        id: String(user.id),
        original: user,
    })), [participants]);
    useEffect(() => { controller.current?.reload(data); }, [data]);
    const originalOf = (item: Item) => (item.original ?? item) as typeof participants[number];
    const participantOptions = config.users
        .filter(user => user.enabled && !project.users.some(member => member.id === user.id))
        .map(user => ({ value: String(user.id), label: user.name }));
    const replaceParticipants = (next: { id: number; readonly: boolean }[]) => action('Project', project.id, 'updateparticipants', {
        users: next.filter(user => user.id !== project.responsible_user_id).map(({ id, readonly }) => ({ id, readonly })),
    });

    const canManage = project.access.manageparticipants;
    const tableConfig: ModuleConfig = {
        listTitle: t('Participants'), titleKey: 'name', subtitleKeys: [], defaultView: 'table', editMode: 'popup', perPage: 10,
        persistState: false, searchKeys: ['name'],
        columns: [
            { key: 'name', label: t('Name'), sortable: true, form: 'none' },
            { key: 'role', label: t('Role'), render: item => <Badge tone={originalOf(item).responsible ? 'info' : undefined}>{item.role}</Badge>, form: 'none' },
            { key: 'user_id', label: t('Participant'), form: 'create', type: 'select', options: participantOptions, required: true, listHidden: true },
            { key: 'readonly', label: t('Access'), form: 'edit', type: 'select', options: [
                { value: 'false', label: t('Read/write') },
                { value: 'true', label: t('Read only') },
            ], render: item => t(originalOf(item).readonly ? 'Read only' : 'Read/write') },
        ],
        tableColumns: ['name', 'role', 'readonly'],
        detailSections: [], filters: [], newItemDefaults: canManage ? { user_id: '' } : {},
        permissions: canManage ? {
            create: true,
            update: item => !originalOf(item).responsible,
            delete: item => !originalOf(item).responsible,
        } : { create: false, update: false, delete: false },
        ...(canManage ? {
            bulkActions: false,
            externallyManagedData: true,
            events: {
                onCreated: async item => {
                    const user = config.users.find(candidate => candidate.id === Number(item.user_id));
                    if (!user || !user.enabled || participants.some(participant => participant.id === user.id))
                        throw new Error(t('Please select a participant'));
                    await runTableOperation(run, () => replaceParticipants([
                        ...participants.map(({ id, readonly }) => ({ id, readonly })),
                        { id: user.id, readonly: false },
                    ]), 'Could not save.');
                },
                onUpdated: async (item, previous) => {
                    const previousUser = originalOf(previous);
                    if (previousUser.responsible || !participants.some(user => user.id === previousUser.id))
                        throw new Error(t('The responsible user cannot be changed here'));
                    await runTableOperation(run, () => replaceParticipants(participants.map(user => ({
                        id: user.id,
                        readonly: user.id === previousUser.id ? item.readonly === 'true' : user.readonly,
                    }))), 'Could not save.');
                },
                onDeleted: async item => {
                    const user = originalOf(item);
                    if (user.responsible)
                        throw new Error(t('The responsible user cannot be deleted here'));
                    await runTableOperation(run, () => replaceParticipants(
                        participants.filter(participant => participant.id !== user.id).map(({ id, readonly }) => ({ id, readonly })),
                    ), 'Could not save.');
                },
            },
        } : {}),
    };
    return <Card><SectionTitle title={t('Participants')} /><p className="text-muted">{t('Participants will be able to view the project and its related risks')}</p>
        <TableModule config={tableConfig} data={data} controllerRef={controller} />
    </Card>;
}
