import { createContext, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type MutableRefObject } from "react";
import { flushSync } from "react-dom";
import { Columns3, Download, Pencil, Trash2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import type { AvailableViewMode, ColumnConfig, DetailSection, Item, ModuleConfig, ModuleController, SortState } from "./helpers/types";
import { bulkPatch, filterItems, moveItem, formatDate, normalizeSearch, pageRange, paginate, SEARCH_DEBOUNCE_MS, SEARCH_MAX, sortItems } from "./helpers/logic";
import { ApiError, crud } from "./helpers/api";
import { tablePayload } from "./helpers/payload";
import { exportTableCsv } from "./helpers/csvExport";
import React from "react";
import { ItemForm } from "./forms/ItemForm";
import { NestedTable } from "./components/NestedTable";
import { TableDialogs } from "./dialogs";
import { ColumnSelectionDialog } from "./dialogs/ColumnSelectionDialog";
import { btnOutline, dialogBoxBase, overlay } from "./helpers/styles";
import { TablePagination } from "./components/TablePagination";
import { TableToolbar } from "./components/TableToolbar";
import { DataTableView } from "./components/DataTableView";
import { ItemDetails } from "./components/ItemDetails";
import { MasterDetailView } from "./components/MasterDetailView";
import { RowActions } from "./components/RowActions";
import { PersonName } from "./components/PersonName";
import { StatusBadge } from "./components/StatusBadge";
import { availableViews, DEFAULT_PAGE_SIZES, initialPageSize, initialTableColumns, initialView, resolveView, writeCookie, writeTableColumns } from "./helpers/persistence";
import { colOptions, customToColumns, linkState, tableDataSource } from "./helpers/tableConfig";
import { badgeTone, dotTone } from "./helpers/tones";
import { t } from "../../lib/i18n";
import { translate } from "./helpers/translate";
// @ts-ignore
import "../../../css/utilities.css";
import "./table.css";

interface Props {
  config: ModuleConfig;
  data: Item[];
  onDataChange?: (data: Item[]) => void;
  /** FK-32: styr tabellen utifrån. */
  controllerRef?: MutableRefObject<ModuleController | null>;
  /** Förälderns ID för underordnad tabell i API-läge (FK-34). */
  parentId?: string;
}

function today() { return new Date().toISOString().slice(0, 10); }

const CloseDetailsContext = createContext<() => void>(() => {});

export function TableModule({ config: rawConfig, data, onDataChange, controllerRef, parentId }: Props) {
  const closeParentDetails = useContext(CloseDetailsContext);
  const config = useMemo<ModuleConfig>(() => rawConfig.customProperties?.length ? {
    ...rawConfig,
    columns: [...rawConfig.columns, ...customToColumns(rawConfig.customProperties, rawConfig.references)],
    formTabs: rawConfig.formTabs ? [...rawConfig.formTabs, t("Custom properties")] : rawConfig.formTabs,
    filters: [...rawConfig.filters, ...rawConfig.customProperties.filter((p) => p.filterable && p.type !== "textarea").map((p) => ({ key: p.key, label: p.label, mode: "multi" as const, options: p.type === "boolean" ? ["true", "false"] : rawConfig.references?.[p.type as keyof NonNullable<ModuleConfig["references"]>] }))],
  } : rawConfig, [rawConfig]);
  const link = useMemo(() => linkState(rawConfig.tableId), [rawConfig.tableId]);
  const [idFilter, setIdFilter] = useState<string | null>(link.id);
  const [tabIndex, setTabIndex] = useState(0);
  const activeTab = tabIndex > 0 && config.filterPresets?.[tabIndex - 1] ? tabIndex : 0;
  const preset = activeTab ? config.filterPresets?.[activeTab - 1] : undefined;
  const effectiveIdFilter = preset ? null : idFilter;
  const persist = config.persistState !== false;
  const views = availableViews(config);
  const [items, setItems] = useState<Item[]>(data);
  const [view, setView] = useState<AvailableViewMode>(() => initialView(config, views));
  const activeView = resolveView(config, views, view);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string | string[]>>(() => {
    const out: Record<string, string | string[]> = {};
    for (const filter of config.filters) {
      const value = link.filters[filter.key] ?? filter.defaultValue;
      if (value === undefined) continue;
      out[filter.key] = filter.mode === "multi" || filter.mode === "tags"
        ? Array.isArray(value) ? [...value] : [value]
        : Array.isArray(value) ? value[0] ?? "" : value;
    }
    return out;
  });
  const [sort, setSort] = useState<SortState>({ key: null, dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => initialPageSize(config));
  useEffect(() => { if (view !== activeView) setView(activeView); }, [view, activeView]);
  useEffect(() => { if (persist) writeCookie("md_view", activeView); }, [activeView, persist]);
  useEffect(() => { if (persist) writeCookie("md_pageSize", String(pageSize)); }, [pageSize, persist]);
  const [selectedId, setSelectedId] = useState<string | null>(data[0]?.id ?? null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeDetails = () => { setDetailsId(null); closeParentDetails(); };
  const [editing, setEditing] = useState<Item | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [columnOpen, setColumnOpen] = useState(false);
  const [columnSelection, setColumnSelection] = useState(() => ({
    tableId: config.tableId,
    persist: config.persistState !== false,
    columns: initialTableColumns(config),
  }));
  const selectedColumns = columnSelection.tableId === config.tableId && columnSelection.persist === persist
    ? columnSelection.columns
    : initialTableColumns(config);
  const changeColumns = (columns: string[] | null) => {
    const next = columns ?? config.defaultTableColumns ?? [];
    writeTableColumns(config, columns);
    setColumnSelection({ tableId: config.tableId, persist, columns: next });
  };
  /** FK-33: per rad högst en öppen underordnad tabell; en ny ersätter den tidigare. */
  const [openChild, setOpenChild] = useState<Record<string, string>>({});

  // FK-11: 250 ms fördröjning, trimning, tillbaka till första sidan.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = normalizeSearch(searchInput);
      setSearch((prev) => { if (prev !== next) setPage(1); return next; });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  const doneRef = useRef<(() => void)[]>([]);
  const loadDoneRef = useRef<(() => void)[]>([]);
  useEffect(() => { const d = doneRef.current; doneRef.current = []; d.forEach((f) => f()); });
  const itemsRef = useRef(items); itemsRef.current = items;
  useImperativeHandle(controllerRef, () => ({
    getItems: () => itemsRef.current,
    reload: (next, done) => {
      if (config.dataSource) { if (done) loadDoneRef.current.push(done); setReloadKey((k) => k + 1); return; }
      if (done) doneRef.current.push(done); setItems((p) => (next ? [...next] : [...p]));
    },
    updateItem: (id, patch, done) => { if (done) doneRef.current.push(done); setItems((p) => p.map((i) => (i.id === id ? { ...i, ...patch } : i))); },
    updateStatus: (id, st, done) => { if (done) doneRef.current.push(done); setItems((p) => p.map((i) => (i.id === id ? { ...i, ...st } : i))); },
  }), []);

  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } onDataChange?.(items); }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  const perm = config.permissions;
  const canCreate = perm?.create !== false;
  const canUpdate = (it: Item) => it.access?.update !== false && it.accessFlags?.update !== false && (typeof perm?.update === "function" ? perm.update(it) : perm?.update !== false);
  const canDelete = (it: Item) => it.access?.delete !== false && it.accessFlags?.delete !== false && (typeof perm?.delete === "function" ? perm.delete(it) : perm?.delete !== false);

  const colLabel = (k: string) => config.columns.find((c) => c.key === k)?.label ?? k;
  const detailColumns = config.columns.filter((c) => !c.listHidden);
  const tableCols = config.defaultTableColumns
    ? config.tableColumns.filter((k) => selectedColumns.includes(k))
    : config.tableColumns.filter((k) => !config.columns.find((c) => c.key === k)?.listHidden);
  const childSections = config.detailSections.filter((s) => s.type === "table");
  const ds = useMemo(() => tableDataSource(config), [config]);
  const dsKey = ds ? JSON.stringify(ds) : "";
  const searchKeysKey = JSON.stringify(config.searchKeys);
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const pendingDelete = useRef(new Set<string>());
  const reportError = (e: unknown) => {
    const err = e instanceof ApiError ? e : new ApiError(0, t("Something went wrong."));
    if (err.status === 401) config.onUnauthorized?.();
    return err;
  };
  const reorderMode = !!config.reorder && !preset;
  const effectiveFilters = preset ? preset.filters : filters;
  const effectiveFiltersKey = JSON.stringify(effectiveFilters);
  const listQuery = () => {
    const f: Record<string, string | string[]> = reorderMode ? {} : { ...effectiveFilters };
    if (effectiveIdFilter) f.id = effectiveIdFilter;
    if (ds?.parentKey && parentId) f[ds.parentKey] = parentId;
    return {
      search: effectiveIdFilter || reorderMode ? "" : search,
      searchKeys: config.searchKeys ?? [],
      filters: f,
      sort: reorderMode ? { key: null, dir: "asc" as const } : sort,
    };
  };
  // API-läge: hämta från servern när sökning, filter, sortering eller sida ändras.
  useEffect(() => {
    if (!ds) return;
    let alive = true;
    setBusy(true);
    setLoadError(null);
    crud.list(ds, { ...listQuery(), page, perPage: pageSize })
      .then((r) => {
        if (!alive) return;
        // FK-18: tom senare sida efter borttagning → visa föregående.
        if (r.items.length === 0 && page > 1 && (r.total ?? 0) > 0) { setPage(page - 1); return; }
        setItems(r.items);
        setTotal(r.total ?? (r.items.length < pageSize && page === 1 ? r.items.length : null));
        setSelectedId((cur) => (cur && r.items.some((i) => i.id === cur) ? cur : r.items[0]?.id ?? null));
      })
      .catch((e) => { if (alive) setLoadError(reportError(e).message); })
      .finally(() => { if (alive) { setBusy(false); const d = loadDoneRef.current; loadDoneRef.current = []; setTimeout(() => d.forEach((f) => f())); } });
    return () => { alive = false; };
  }, [dsKey, search, searchKeysKey, effectiveFiltersKey, activeTab, page, pageSize, sort, effectiveIdFilter, parentId, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = () => setReloadKey((k) => k + 1);

  const visible = useMemo(() => ds ? items : effectiveIdFilter ? items.filter((i) => String(i.id) === effectiveIdFilter) : reorderMode ? items : sortItems(filterItems(items, search, config.searchKeys, effectiveFilters), sort), [ds, items, search, effectiveFiltersKey, sort, config.searchKeys, effectiveIdFilter, reorderMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const local = paginate(visible, page, pageSize);
  const pageItems = ds ? items : local.pageItems;
  const totalPages = ds ? Math.max(1, Math.ceil((total ?? 0) / pageSize)) : local.totalPages;
  const current = ds ? page : local.current;
  const totalCount = ds ? total : visible.length;
  const range = pageRange(current, pageSize, totalCount ?? 0);
  const hiddenFilterKeys = new Set(config.filters.filter((filter) => filter.userSelectable === false).map((filter) => filter.key));
  const activeFilterCount = (preset ? 0 : Object.entries(filters).filter(([key, value]) => !hiddenFilterKeys.has(key) && (Array.isArray(value) ? value.length : value)).length) + (sort.key ? 1 : 0);
  const allValues = (key: string) => Array.from(new Set(items.flatMap((i) => (Array.isArray(i[key]) ? i[key] : i[key] != null ? [i[key]] : [])).map(String))).sort((a, b) => a.localeCompare(b, "sv"));
  const setFilter = (key: string, v: string | string[]) => { setFilters((p) => ({ ...p, [key]: v })); setPage(1); };
  const selected = pageItems.find((i) => i.id === selectedId) ?? pageItems[0] ?? null;
  const detailsItem = items.find((item) => item.id === detailsId) ?? null;

  const columnValue = (key: string, item: Item) => {
    const col = config.columns.find((c) => c.key === key);
    return col?.value ? col.value(item) : item[key];
  };
  const renderValue = (key: string, value: any, item?: Item) => {
    const col = config.columns.find((c) => c.key === key);
    if (col?.render && item) return <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>{col.render(item)}</span>;
    if (col?.value && item) value = col.value(item);
    if (col?.type === "status-badge") return <StatusBadge value={String(value ?? "")} colors={col.badgeColors} />;
    const b = config.badges?.[key]?.[value];
    if (b) return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${badgeTone[b]}`}>{value}</span>;
    const d = config.statusDots?.[key]?.[value];
    if (d) return <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${dotTone[d]}`} />{value}</span>;
    if (col?.type === "date") return <>{formatDate(value)}</>;
    if (col?.type === "datetime") return <>{formatDate(value, true)}</>;
    if (col?.type === "file") return <>{value?.name ?? ""}</>;
    if (col?.type === "person_name") {
      const personId = value && typeof value === "object" ? value.id : value;
      const optionName = colOptions(col, item).find((option) => option.value === String(personId ?? ""))?.label;
      const name = optionName
        ?? (value && typeof value === "object" ? String(value.name ?? "") : String(value ?? ""));
      return <PersonName name={name} avatar={optionName !== t("None")} />;
    }
    if (col?.type === "textarea") return <span className="whitespace-pre-wrap break-words">{String(value ?? "")}</span>;
    if (col && (col.options || col.optionsFor)) {
      const opts = colOptions(col);
      const lbl = (v: any) => { const id = typeof v === "object" && v ? v.id : v; return opts.find((o) => o.value === String(id))?.label ?? String(id ?? ""); };
      return <>{Array.isArray(value) ? value.map(lbl).join(", ") : lbl(value)}</>;
    }
    return <>{Array.isArray(value) ? value.join(", ") : String(value ?? "")}</>;
  };

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await exportTableCsv({
        dataSource: ds,
        query: listQuery(),
        rows: visible,
        columns: config.tableColumns,
        label: colLabel,
        renderValue: (key, item) => renderValue(key, item[key], item),
        filename: config.listTitle,
      });
    } catch (e) {
      setExportError(reportError(e).message);
    } finally {
      setExporting(false);
    }
  };

  // Massredigering och massradering (tabellvy)
  const [checked, setChecked] = useState<Set<string>>(new Set());
  useEffect(() => { setChecked((c) => { const n = new Set(Array.from(c).filter((id) => items.some((i) => i.id === id))); return n.size === c.size ? c : n; }); }, [items]);
  const toggleCheck = (id: string) => setChecked((c) => { const n = new Set(c); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const [bulkStep, setBulkStep] = useState<"fields" | "form" | null>(null);
  const [bulkFields, setBulkFields] = useState<string[]>([]);
  const [bulkDelete, setBulkDelete] = useState(false);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const checkedItems = items.filter((i) => checked.has(i.id));
  const bulkConfig: ModuleConfig = {
    ...config, formTabs: undefined, titleKey: bulkFields.includes(config.titleKey) ? config.titleKey : "__none__",
    columns: config.columns.filter((c) => bulkFields.includes(c.key)).map((c) => ({ ...c, form: "both" as const, tab: undefined })),
    detailSections: config.detailSections.filter((d) => bulkFields.includes(d.key)).map((d) => ({ ...d, tab: undefined })),
  };
  const bulkStart = (): Item => {
    // Startvärde: gemensamt värde om alla markerade har samma, annars tomt.
    const out: Item = { id: "__bulk__" };
    for (const k of bulkFields) {
      const vals = checkedItems.map((i) => JSON.stringify(i[k] ?? null));
      out[k] = vals.every((v) => v === vals[0]) ? checkedItems[0]?.[k] : Array.isArray(checkedItems[0]?.[k]) ? [] : "";
    }
    return out;
  };
  const saveBulk = async (draft: Item): Promise<{ fields?: Record<string, string>; message?: string } | null> => {
    const r = bulkPatch(items, Array.from(checked), bulkFields, draft, canUpdate);
    if (ds) {
      const failed: string[] = [];
      for (const id of r.allowedIds) {
        try {
          const prev = items.find((i) => i.id === id)!;
          const needsPayloadRules = config.omitPayloadFields || config.columns.some((column) => column.apiField === false && column.apiWriteField !== true);
          const payload = needsPayloadRules
            ? tablePayload(config, { ...prev, ...r.patch }, { isNew: false, original: prev }, r.patch)
            : r.patch;
          const saved = await crud.update(ds, id, payload);
          config.events?.onUpdated?.(saved, prev);
        }
        catch (e) { failed.push(e instanceof Error && !(e instanceof ApiError) ? e.message : reportError(e).message); }
      }
      reload();
      if (failed.length && failed.length === r.allowedIds.length) return { message: translate("No items could be saved: {error}", { error: failed[0] }) };
      setBulkMsg(`${translate("{count} items updated.", { count: r.allowedIds.length - failed.length })}${failed.length ? ` ${translate("{count} failed: {error}", { count: failed.length, error: failed[0] })}` : ""}${r.skippedIds.length ? ` ${translate("{count} skipped (no permission).", { count: r.skippedIds.length })}` : ""}`);
    } else {
      const succeeded: string[] = []; const failed: string[] = [];
      for (const id of r.allowedIds) {
        const prev = items.find((i) => i.id === id)!;
        try { await config.events?.onUpdated?.({ ...prev, ...r.patch }, prev); succeeded.push(id); }
        catch (e) { failed.push(e instanceof Error ? e.message : reportError(e).message); }
      }
      if (failed.length && !succeeded.length) return { message: translate("No items could be saved: {error}", { error: failed[0] }) };
      if (!config.externallyManagedData) setItems((all) => all.map((item) => succeeded.includes(item.id) ? { ...item, ...r.patch } : item));
      setBulkMsg(`${translate("{count} items updated.", { count: succeeded.length })}${failed.length ? ` ${translate("{count} failed: {error}", { count: failed.length, error: failed[0] })}` : ""}${r.skippedIds.length ? ` ${translate("{count} skipped (no permission).", { count: r.skippedIds.length })}` : ""}`);
    }
    setBulkStep(null);
    return null;
  };
  const runBulkDelete = async () => {
    const targets = checkedItems.filter(canDelete);
    const skipped = checkedItems.length - targets.length;
    setBulkBusy(true);
    let ok = 0; const failed: string[] = [];
    for (const it of targets) {
      if (ds) {
        try { await crud.remove(ds, it.id); config.events?.onDeleted?.(it); ok++; } catch (e) { failed.push(reportError(e).message); }
      } else {
        try { await config.events?.onDeleted?.(it); if (!config.externallyManagedData) setItems((all) => all.filter((item) => item.id !== it.id)); ok++; }
        catch (e) { failed.push(e instanceof Error ? e.message : reportError(e).message); }
      }
    }
    if (ds) reload();
    setChecked(new Set());
    setBulkBusy(false);
    setBulkDelete(false);
    setBulkMsg(`${translate("{count} items deleted.", { count: ok })}${failed.length ? ` ${translate("{count} failed: {error}", { count: failed.length, error: failed[0] })}` : ""}${skipped ? ` ${translate("{count} skipped (no permission).", { count: skipped })}` : ""}`);
  };

  const startEdit = (item: Item, fresh = false) => { setEditing(structuredClone(item)); setIsNew(fresh); };
  const startNew = () => startEdit({ ...structuredClone(config.newItemDefaults), ...(ds?.parentKey && parentId ? { [ds.parentKey]: parentId } : {}), id: ds ? "" : crypto.randomUUID(), ...(ds ? {} : { createdAt: today(), updatedAt: today() }) }, true);
  /** Returnerar fältfel (422) eller ett allmänt fel; null vid lyckat sparande. */
  const save = async (item: Item): Promise<{ fields?: Record<string, string>; message?: string } | null> => {
    if (ds) {
      const prev = items.find((p) => p.id === item.id);
      try {
        const payload = tablePayload(config, item, { isNew, original: isNew ? undefined : prev });
        const saved = isNew ? await crud.create(ds, payload) : await crud.update(ds, item.id, payload);
        if (isNew) config.events?.onCreated?.(saved); else if (prev) config.events?.onUpdated?.(saved, prev);
        setEditing(null);
        setSelectedId(saved.id);
        if (isNew && config.retainCreatedItem && !preset) {
          setItems((current) => [saved, ...current.filter((existing) => existing.id !== saved.id)].slice(0, pageSize));
          setTotal((current) => current === null ? null : current + 1);
        } else {
          if (isNew) setPage(1);
          reload();
        }
        return null;
      } catch (e) {
        if (e instanceof Error && !(e instanceof ApiError)) return { message: e.message };
        const err = reportError(e);
        return { fields: err.status === 422 ? err.fieldErrors : undefined, message: err.message };
      }
    }
    const next = { ...item, updatedAt: today() };
    const prev = items.find((p) => p.id === next.id);
    try {
      if (isNew) await config.events?.onCreated?.(next);
      else if (prev) await config.events?.onUpdated?.(next, prev);
    } catch (e) {
      return { message: e instanceof Error ? e.message : reportError(e).message };
    }
    if (!config.externallyManagedData) {
      setItems((all) => (isNew ? [next, ...all] : all.map((p) => (p.id === next.id ? next : p))));
      setSelectedId(next.id);
    }
    setEditing(null);
    return null;
  };
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const remove = async (item: Item) => {
    if (ds) {
      if (pendingDelete.current.has(item.id)) return; // FK-28: inte flera gånger
      pendingDelete.current.add(item.id);
      try {
        await crud.remove(ds, item.id);
        config.events?.onDeleted?.(item);
        setDeleting(null);
        setDetailsId((id) => id === item.id ? null : id);
        reload();
      } catch (e) {
        setDeleteError(reportError(e).message);
      } finally {
        pendingDelete.current.delete(item.id);
      }
      return;
    }
    if (pendingDelete.current.has(item.id)) return;
    pendingDelete.current.add(item.id);
    try {
      await config.events?.onDeleted?.(item);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : reportError(e).message);
      return;
    } finally {
      pendingDelete.current.delete(item.id);
    }
    if (!config.externallyManagedData) {
      setItems((prev) => prev.filter((p) => p.id !== item.id));
      if (selectedId === item.id) setSelectedId(null);
    }
    setDeleting(null);
    setDetailsId((id) => id === item.id ? null : id);
  };
  const updateChildRows = (parentId: string, key: string, rows: Item[]) =>
    setItems((all) => all.map((p) => (p.id === parentId ? { ...p, [key]: rows } : p)));

  const inlineEditing = config.editMode === "inline" && editing;

  const actions = (item: Item, stacked = false, group: "all" | "fixed" | "commands" = "all") => (
    <RowActions
      config={config}
      item={item}
      stacked={stacked}
      group={group}
      canUpdate={canUpdate(item)}
      canDelete={canDelete(item)}
      onRunCommand={runCommand}
      onEdit={startEdit}
      onDelete={setDeleting}
    />
  );

  const childTable = (item: Item, s: DetailSection) =>
    s.childConfig ? (
      s.childConfig.dataSource
        ? <TableModule key={`${item.id}-${s.key}`} config={{ persistState: false, ...s.childConfig }} data={[]} parentId={item.id} />
        : <TableModule key={`${item.id}-${s.key}`} config={{ persistState: false, ...s.childConfig }} data={item[s.key] ?? []} onDataChange={(rows) => updateChildRows(item.id, s.key, rows)} />
    ) : <NestedTable section={s} rows={item[s.key] ?? []} />;

  const details = (item: Item) => (
    <ItemDetails
      config={config}
      item={item}
      detailColumns={detailColumns}
      editing={editing}
      inlineEditing={!!inlineEditing}
      tagSuggestions={allValues}
      renderActions={(item) => actions(item, false, "fixed")}
      renderCommands={(item) => actions(item, false, "commands")}
      renderValue={renderValue}
      renderChildTable={childTable}
      onCancelEdit={() => setEditing(null)}
      onSave={save}
    />
  );

  const statusMark = (it: Item) => {
    const st = config.status?.(it);
    return st ? <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-muted-foreground" title={st.label}><span className={`h-2 w-2 rounded-full ${dotTone[st.tone]}`} />{st.label}</span> : null;
  };
  const [cmdError, setCmdError] = useState<string | null>(null);
  const runCommand = async (c: NonNullable<ModuleConfig["rowCommands"]>[number], item: Item) => {
    if (c.serverAction && ds) {
      if (c.serverAction.confirm && !window.confirm(c.serverAction.confirm)) return;
      setCmdError(null);
      try { await crud.action(ds, item.id, c.serverAction.name, c.serverAction.method); reload(); }
      catch (e) { setCmdError(reportError(e).message); }
    }
    if (c.onClick) {
      flushSync(closeDetails);
      c.onClick(item);
    }
  };
  // Reorder-läge: endast tabellvy, ingen sökning, filtrering eller sortering; dra och släpp rader.
  const effView: AvailableViewMode = reorderMode ? "table" : activeView;
  const canMove = reorderMode && !effectiveIdFilter;
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const moveTo = (it: Item, toIndex: number) => {
    const r = moveItem(pageItems, it.id, toIndex);
    if (!r.moved) return;
    // Optimistisk ny ordning; servern får sista ordet vid omladdning.
    if (ds) setItems(r.list);
    else setItems((all) => {
      const others = all.filter((x) => !pageItems.some((p) => p.id === x.id));
      const start = all.findIndex((x) => x.id === pageItems[0]?.id);
      return [...others.slice(0, start), ...r.list, ...others.slice(start)];
    });
    config.reorder?.onMoved?.(it, r.previous);
    if (ds) {
      // after_id = posten som föregår; null = överst. Överst på en senare sida föregås av sista posten på sidan innan.
      const prevId = async () => {
        if (r.previous) return r.previous.id;
        if (current <= 1) return null;
        const prev = await crud.list(ds, { page: current - 1, perPage: pageSize, filters: ds.parentKey && parentId ? { [ds.parentKey]: parentId } : {} });
        return prev.items[prev.items.length - 1]?.id ?? null;
      };
      prevId()
        .then((after_id) => crud.action(ds, it.id, ds.reorderAction ?? "reorder", "POST", { after_id }))
        .then(reload, (e) => { setCmdError(reportError(e).message); reload(); });
    }
  };
  const move = (it: Item, dir: -1 | 1) => moveTo(it, pageItems.findIndex((x) => x.id === it.id) + dir);

  const table = (
    <div className="rounded-lg border bg-card shadow-sm">
      <TableToolbar
        title={config.listTitle}
        count={totalCount ?? items.length}
        reorderMode={reorderMode}
        idFilter={effectiveIdFilter}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        searchMax={SEARCH_MAX}
        activeFilterCount={activeFilterCount}
        filterLocked={!!preset}
        view={activeView}
        availableViews={views}
        viewChangeDisabled={!!inlineEditing}
        onViewChange={(nextView) => { if (!inlineEditing) setView(nextView); }}
        canCreate={canCreate}
        onCreate={startNew}
        onOpenFilters={() => setFilterOpen(true)}
      />
      {effView === "table" && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-b px-3 py-2">
          <button className={btnOutline} disabled={!!inlineEditing || busy || !!loadError || exporting || (!effectiveIdFilter && !reorderMode && search !== normalizeSearch(searchInput))} onClick={exportCsv}>
            <Download className="h-4 w-4" />{t("Export as CSV")}
          </button>
          {config.defaultTableColumns && <button className={btnOutline} disabled={!!inlineEditing} onClick={() => setColumnOpen(true)}>
            <Columns3 className="h-4 w-4" />{t("Columns")}
          </button>}
        </div>
      )}

      {effectiveIdFilter && (
        <div className="flex items-center gap-2 border-b bg-accent/50 px-3 py-1.5 text-sm text-accent-foreground">
          {t("Showing only item with ID")} <strong>{effectiveIdFilter}</strong>
          <button aria-label={t("Remove ID filter")} className="ml-1 rounded p-0.5 hover:bg-accent" onClick={() => setIdFilter(null)}><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      {sort.key && (
        <div className="flex items-center gap-2 border-b bg-accent/50 px-3 py-1.5 text-sm text-accent-foreground">
          {t("Sorted by:")} <strong>{colLabel(sort.key)} {sort.dir === "asc" ? "↑" : "↓"}</strong>
          <button aria-label={t("Remove sorting")} className="ml-1 rounded p-0.5 hover:bg-accent" onClick={() => setSort({ key: null, dir: "asc" })}><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {effView === "table" && config.bulkActions !== false && (perm?.update !== false || perm?.delete !== false) && checked.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-accent/50 px-3 py-2 text-sm text-accent-foreground">
          <strong>{translate("{count} selected", { count: checked.size })}</strong>
          <button className={btnOutline} onClick={() => { setBulkFields([]); setBulkStep("fields"); }}><Pencil className="h-4 w-4" />{t("Edit selected")}</button>
          <button className={`${btnOutline} text-destructive`} onClick={() => setBulkDelete(true)}><Trash2 className="h-4 w-4" />{t("Delete selected")}</button>
          <button className={`${btnOutline} ml-auto`} onClick={() => setChecked(new Set())}>{t("Deselect all")}</button>
        </div>
      )}
      {bulkMsg && (
        <div role="status" className="flex items-center gap-2 border-b px-3 py-2 text-sm">
          {bulkMsg}<button aria-label={t("Dismiss message")} className="ml-auto rounded p-0.5 hover:bg-accent" onClick={() => setBulkMsg(null)}><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      {inlineEditing && isNew && <div className="border-b p-4"><ItemForm tagSuggestions={allValues} config={config} item={editing!} isNew onCancel={() => setEditing(null)} onSave={save} /></div>}

      {cmdError && <p role="alert" className="border-b px-3 py-2 text-sm text-destructive">{cmdError}</p>}
      {exportError && <p role="alert" className="border-b px-3 py-2 text-sm text-destructive">{exportError}</p>}
      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-2 border-b bg-[hsl(var(--badge-danger))] px-3 py-2 text-sm text-[hsl(var(--badge-danger-foreground))]">
          {loadError}<button className={btnOutline} onClick={reload}>{t("Retry")}</button>
        </div>
      )}
      {/* Views */}
      <div aria-busy={busy} className={`ls-table-content relative ${busy ? "pointer-events-none" : ""}`}>
      {busy && <div className="ls-table-loading" role="status"><span>{t("Loading…")}</span></div>}
      {pageItems.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">{busy ? "" : t("No results.")}</p>
      ) : effView === "master-detail" ? (
        <MasterDetailView
          items={pageItems}
          config={config}
          selected={selected}
          selectedId={selected?.id ?? null}
          onSelect={setSelectedId}
          renderStatus={statusMark}
          renderSubtitleValue={(key, item) => renderValue(key, item[key], item)}
          subtitleValue={columnValue}
          renderDetails={details}
        />
      ) : (
        <DataTableView
          items={pageItems}
          config={config}
          columns={tableCols}
          childSections={childSections}
          canMove={canMove}
          isReorderMode={reorderMode}
          checked={checked}
          onToggle={toggleCheck}
          onTogglePage={(checkedOnPage) => setChecked((currentChecked) => {
            const next = new Set(currentChecked);
            pageItems.forEach((item) => checkedOnPage ? next.add(item.id) : next.delete(item.id));
            return next;
          })}
          sort={sort}
          onSortChange={setSort}
          editing={editing}
          isInlineEditing={!!inlineEditing && !detailsItem}
          isNew={isNew}
          tagSuggestions={allValues}
          onCancelEdit={() => setEditing(null)}
          onSave={save}
          renderValue={renderValue}
          onShowDetails={(item, trigger) => {
            detailsTriggerRef.current = trigger;
            setCmdError(null);
            setDetailsId(item.id);
          }}
          detailsDisabled={!!inlineEditing && !detailsItem}
          onMove={moveTo}
          onMoveBy={move}
          dragId={dragId}
          setDragId={setDragId}
          dropIndex={dropIndex}
          setDropIndex={setDropIndex}
          openChild={openChild}
          onToggleChild={(itemId, sectionKey) => setOpenChild((current) => {
            const next = { ...current };
            if (next[itemId] === sectionKey) delete next[itemId];
            else next[itemId] = sectionKey;
            return next;
          })}
          onCloseChild={(itemId) => setOpenChild((current) => {
            const next = { ...current };
            delete next[itemId];
            return next;
          })}
          renderChildTable={childTable}
        />
      )}

      </div>
      {/* Pagination (FK-16): döljs om servern inte anger totalt antal. */}
      {totalCount != null && (
        <TablePagination
          range={range}
          page={current}
          pageSize={pageSize}
          totalPages={totalPages}
          pageSizeOptions={config.pageSizeOptions ?? DEFAULT_PAGE_SIZES}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        />
      )}

      {config.defaultTableColumns && <ColumnSelectionDialog open={columnOpen} onOpenChange={setColumnOpen} config={config} selected={selectedColumns} onChange={changeColumns} />}
      <Dialog.Root open={!!detailsItem} onOpenChange={(open) => {
        if (!open) {
          setDetailsId(null);
          setCmdError(null);
          if (config.editMode === "inline") setEditing(null);
        }
      }}>
        <Dialog.Portal>
          <div className="ls-table">
            <Dialog.Overlay className={overlay} />
            <Dialog.Content
              className={dialogBoxBase}
              style={{ maxWidth: "56rem" }}
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                if (detailsTriggerRef.current?.isConnected) {
                  event.preventDefault();
                  detailsTriggerRef.current.focus();
                }
              }}
              onEscapeKeyDown={(event) => { if (inlineEditing) event.preventDefault(); }}
              onPointerDownOutside={(event) => { if (inlineEditing) event.preventDefault(); }}
              onInteractOutside={(event) => { if (inlineEditing) event.preventDefault(); }}
            >
              {detailsItem && <>
                <div className="mb-4 flex items-start justify-between gap-4">
                  <Dialog.Title className="text-xl font-semibold">{String(detailsItem[config.titleKey] ?? "")}</Dialog.Title>
                  <Dialog.Close className={`${btnOutline} px-2`} aria-label={t("Close")} disabled={!!inlineEditing}><X className="h-4 w-4" /></Dialog.Close>
                </div>
                {cmdError && <p role="alert" className="mb-3 text-sm text-destructive">{cmdError}</p>}
                <CloseDetailsContext.Provider value={closeDetails}>{details(detailsItem)}</CloseDetailsContext.Provider>
              </>}
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>
      <TableDialogs
        config={config}
        filters={filters}
        setFilters={setFilters}
        setFilter={setFilter}
        allValues={allValues}
        sort={sort}
        setSort={setSort}
        setPage={setPage}
        filterOpen={filterOpen}
        filterLocked={!!preset}
        setFilterOpen={setFilterOpen}
        editing={editing}
        setEditing={setEditing}
        isNew={isNew}
        save={save}
        bulkStep={bulkStep}
        setBulkStep={setBulkStep}
        checkedCount={checked.size}
        checkedItems={checkedItems}
        canUpdate={canUpdate}
        bulkFields={bulkFields}
        setBulkFields={setBulkFields}
        bulkConfig={bulkConfig}
        bulkStart={bulkStart}
        saveBulk={saveBulk}
        bulkDelete={bulkDelete}
        setBulkDelete={setBulkDelete}
        bulkBusy={bulkBusy}
        runBulkDelete={runBulkDelete}
        deleting={deleting}
        setDeleting={setDeleting}
        deleteError={deleteError}
        setDeleteError={setDeleteError}
        canDelete={canDelete}
        remove={remove}
      />

    </div>
  );

  return (
    <div className="ls-table">
      {config.filterPresets?.length ? (
        <Tabs.Root value={String(activeTab)} activationMode="manual" onValueChange={(value) => {
          const next = Number(value);
          if (next === activeTab) return;
          if (ds) setBusy(true);
          setTabIndex(next);
          setPage(1);
          setChecked(new Set());
          setOpenChild({});
        }}>
          <Tabs.List aria-label={config.listTitle} className="mb-3 flex overflow-x-auto border-b">
            {[config.allTabLabel ?? t("All"), ...config.filterPresets.map((entry) => entry.label)].map((label, index) => (
              <Tabs.Trigger key={index} value={String(index)} disabled={!!inlineEditing} className="-mb-px inline-flex shrink-0 items-center border-b-2 border-transparent px-3 py-1.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:font-medium data-[state=active]:text-foreground">
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content value={String(activeTab)}>{table}</Tabs.Content>
        </Tabs.Root>
      ) : table}
    </div>
  );
}
