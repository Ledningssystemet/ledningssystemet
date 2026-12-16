import type { ModuleConfig } from "./helpers/types";

export interface TableConfigExtension {
  id: string;
  order?: number;
  transform: (config: ModuleConfig) => ModuleConfig;
}

const extensions = new Map<string, Map<string, TableConfigExtension>>();

export function registerTableConfigExtension(table: string, extension: TableConfigExtension): void {
  if (!table.trim() || !extension?.id?.trim() || typeof extension.transform !== "function"
    || (extension.order !== undefined && !Number.isFinite(extension.order))) {
    throw new Error(`Invalid table configuration extension for "${table}"`);
  }
  const registered = extensions.get(table) ?? new Map<string, TableConfigExtension>();
  if (registered.has(extension.id)) {
    throw new Error(`Table configuration extension "${extension.id}" is already registered for "${table}"`);
  }
  registered.set(extension.id, { ...extension });
  extensions.set(table, registered);
}

export function applyTableConfigExtensions(table: string, config: ModuleConfig): ModuleConfig {
  const registered = Array.from(extensions.get(table)?.values() ?? []);
  registered.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return registered.reduce((current, extension) => extension.transform(current), config);
}
