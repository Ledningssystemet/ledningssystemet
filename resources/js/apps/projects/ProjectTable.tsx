import React, { useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { TableModule } from '../../components/table/TableModule';
import type { ColumnConfig, Item, ModuleConfig, ModuleController } from '../../components/table/helpers/types';
import type { DataSource } from '../../components/table/helpers/api';

type Column<T> = Pick<ColumnConfig, 'form' | 'type' | 'badgeColors' | 'options' | 'optionsFor' | 'multiple' | 'required' | 'maxLength' | 'min' | 'max' | 'step' | 'help' | 'pattern' | 'patternMessage' | 'tab' | 'fullWidth'> & {
    key: string;
    label: string;
    value: (item: T) => string | number | string[] | null;
    render?: (item: T) => ReactNode;
    sortable?: boolean;
    listHidden?: boolean;
    tableHidden?: boolean;
    apiField?: boolean;
};

export function ProjectTable<T extends { id: number; status?: Item['status'] }>({ title, rows, columns, searchKeys, filters = [], filterPresets, allTabLabel, subtitleKeys = [], commands, titleKey = columns[0].key, defaultView = 'table', viewModes, formTabs, hideStatusMessage, createConfig, crud, dataSource, controllerRef }: {
    title: string; rows: T[]; columns: Column<T>[]; searchKeys: string[];
    filters?: ModuleConfig['filters'];
    filterPresets?: ModuleConfig['filterPresets'];
    allTabLabel?: ModuleConfig['allTabLabel'];
    subtitleKeys?: ModuleConfig['subtitleKeys'];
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
        onCreated?: (item: Item) => void | Promise<void>;
        onUpdated?: (item: Item, previous: T) => void | Promise<void>;
        onDeleted?: (item: T) => void | Promise<void>;
        deleteDescription?: (item: T) => string;
        formState?: ModuleConfig['formState'];
    };
    dataSource?: DataSource;
    controllerRef?: MutableRefObject<ModuleController | null>;
}) {
    const internalController = useRef<ModuleController | null>(null);
    const controller = controllerRef ?? internalController;
    const data = useMemo<Item[]>(() => rows.map(item => ({
        ...Object.fromEntries(columns.map(column => [column.key, column.value(item)])),
        id: String(item.id),
        ...(item.status !== undefined ? { status: item.status } : {}),
        original: item,
    })), [rows, columns]);
    useEffect(() => { if (!dataSource) controller.current?.reload(data); }, [data, dataSource]);
    const originalOf = (row: Item) => (row.original ?? row) as T;

    const config: ModuleConfig = {
        dataSource,
        listTitle: title, titleKey, subtitleKeys,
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
                apiField: column.apiField,
                value: column.apiField === false ? row => column.value(originalOf(row)) : undefined,
                render: render ? row => render(row.original ?? row) : undefined,
                listHidden: column.listHidden,
                fullWidth: column.fullWidth,
                form: column.form ?? 'none',
                tab: column.tab,
                type: column.type,
                badgeColors: column.badgeColors,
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
        detailSections: [], filters, filterPresets, allTabLabel, newItemDefaults: crud?.defaults ?? createConfig?.defaults ?? {},
        permissions: crud ? {
            create: crud.permissions.create,
            update: row => crud.permissions.update(originalOf(row)),
            delete: row => crud.permissions.delete(originalOf(row)),
        } : { create: !!createConfig, update: false, delete: false },
        bulkActions: crud ? false : undefined,
        externallyManagedData: !!crud,
        deleteDescription: crud?.deleteDescription ? row => crud.deleteDescription!(originalOf(row)) : undefined,
        formState: crud?.formState,
        events: crud ? {
            onCreated: crud.onCreated,
            onUpdated: crud.onUpdated ? (row, previous) => crud.onUpdated!(row, originalOf(previous)) : undefined,
            onDeleted: crud.onDeleted ? row => crud.onDeleted!(originalOf(row)) : undefined,
        } : createConfig ? { onCreated: item => createConfig.onCreated(item) } : undefined,
        rowCommands: commands?.map(command => ({
            label: command.label,
            onClick: row => command.onClick(originalOf(row)),
            visible: command.visible ? row => command.visible!(originalOf(row)) : undefined,
        })),
    };

    return <TableModule config={config} data={data} controllerRef={controller} />;
}
