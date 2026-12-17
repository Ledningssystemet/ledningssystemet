import React, { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { TableModule } from '../../components/table/TableModule';
import type { ColumnConfig, Item, ModuleConfig, ModuleController } from '../../components/table/helpers/types';

type Column<T> = Pick<ColumnConfig, 'form' | 'type' | 'options' | 'optionsFor' | 'multiple' | 'required' | 'maxLength' | 'min' | 'max' | 'step' | 'help' | 'pattern' | 'patternMessage' | 'tab' | 'fullWidth'> & {
    key: string;
    label: string;
    value: (item: T) => string | number | string[] | null;
    render?: (item: T) => ReactNode;
    sortable?: boolean;
    listHidden?: boolean;
    tableHidden?: boolean;
};

export function ProjectTable<T extends { id: number; status?: Item['status'] }>({ title, rows, columns, searchKeys, filters = [], commands, titleKey = columns[0].key, defaultView = 'table', viewModes, formTabs, hideStatusMessage, createConfig, crud }: {
    title: string; rows: T[]; columns: Column<T>[]; searchKeys: string[];
    filters?: ModuleConfig['filters'];
    commands?: { label: string; onClick: (item: T) => void; visible?: (item: T) => boolean }[];
    titleKey?: string;
    defaultView?: ModuleConfig['defaultView'];
    viewModes?: ModuleConfig['viewModes'];
    formTabs?: string[];
    hideStatusMessage?: boolean;
    createConfig?: { defaults: Record<string, unknown>; onCreated: (item: Item) => void | Promise<void> };
    crud?: {
        defaults: Record<string, unknown>;
        permissions: { create: boolean; update: (item: T) => boolean; delete: (item: T) => boolean };
        onCreated: (item: Item) => Promise<void>;
        onUpdated: (item: Item, previous: T) => Promise<void>;
        onDeleted: (item: T) => Promise<void>;
        deleteDescription?: (item: T) => string;
        formState?: ModuleConfig['formState'];
    };
}) {
    const controller = useRef<ModuleController | null>(null);
    const data = useMemo<Item[]>(() => rows.map(item => ({
        ...Object.fromEntries(columns.map(column => [column.key, column.value(item)])),
        id: String(item.id),
        ...(item.status !== undefined ? { status: item.status } : {}),
        original: item,
    })), [rows, columns]);
    useEffect(() => { controller.current?.reload(data); }, [data]);

    const config: ModuleConfig = {
        listTitle: title, titleKey, subtitleKeys: [],
        defaultView,
        viewModes,
        formTabs,
        hideStatusMessage,
        editMode: 'popup', perPage: 10, persistState: false,
        searchKeys,
        columns: columns.map(column => {
            const render = column.render;
            return {
                key: column.key, label: column.label, sortable: column.sortable,
                render: render ? row => render(row.original ?? row) : undefined,
                listHidden: column.listHidden,
                fullWidth: column.fullWidth,
                form: column.form ?? 'none',
                tab: column.tab,
                type: column.type,
                options: column.options,
                optionsFor: column.optionsFor,
                multiple: column.multiple,
                required: column.required,
                maxLength: column.maxLength,
                min: column.min, max: column.max, step: column.step, help: column.help,
                pattern: column.pattern, patternMessage: column.patternMessage,
            };
        }),
        tableColumns: columns.filter(column => !column.tableHidden).map(column => column.key),
        detailSections: [], filters, newItemDefaults: crud?.defaults ?? createConfig?.defaults ?? {},
        permissions: crud ? {
            create: crud.permissions.create,
            update: row => crud.permissions.update(row.original),
            delete: row => crud.permissions.delete(row.original),
        } : { create: !!createConfig, update: false, delete: false },
        bulkActions: crud ? false : undefined,
        externallyManagedData: !!crud,
        deleteDescription: crud?.deleteDescription ? row => crud.deleteDescription!(row.original) : undefined,
        formState: crud?.formState,
        events: crud ? {
            onCreated: crud.onCreated,
            onUpdated: (row, previous) => crud.onUpdated(row, previous.original),
            onDeleted: row => crud.onDeleted(row.original),
        } : createConfig ? { onCreated: item => createConfig.onCreated(item) } : undefined,
        rowCommands: commands?.map(command => ({
            label: command.label,
            onClick: row => command.onClick(row.original ?? row),
            visible: command.visible ? row => command.visible!(row.original ?? row) : undefined,
        })),
    };

    return <TableModule config={config} data={data} controllerRef={controller} />;
}
