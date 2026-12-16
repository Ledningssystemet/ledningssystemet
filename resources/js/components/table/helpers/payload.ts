import { isFile } from "./api";
import type { Item, ModuleConfig } from "./types";

export function tablePayload(
  config: ModuleConfig,
  draft: Item,
  context: { isNew: boolean; original?: Item },
  values: Record<string, any> = draft,
): Record<string, any> {
  const { id, ...payload } = values;
  for (const key of config.omitPayloadFields?.(draft, context) ?? []) delete payload[key];
  for (const column of config.columns) {
    if (column.apiField === false && column.apiWriteField !== true) {
      delete payload[column.key];
    } else if (column.type === "file" && !isFile(payload[column.key])) {
      delete payload[column.key];
    } else if (column.type === "select" && column.multiple && Array.isArray(payload[column.key])) {
      payload[column.key] = payload[column.key].map((value: any) =>
        value && typeof value === "object" && "id" in value ? String(value.id) : value,
      );
    }
  }
  return payload;
}
