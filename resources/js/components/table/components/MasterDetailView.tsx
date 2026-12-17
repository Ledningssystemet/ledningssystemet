import React, { type ReactNode } from "react";
import type { Item, ModuleConfig } from "../helpers/types";
import { t } from "../../../lib/i18n";
import { ServerItemStatus } from "./ServerItemStatus";

type Props = {
  items: Item[];
  config: ModuleConfig;
  selected: Item | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  renderStatus: (item: Item) => ReactNode;
  renderSubtitleValue: (key: string, item: Item) => ReactNode;
  subtitleValue: (key: string, item: Item) => unknown;
  renderDetails: (item: Item) => ReactNode;
};

export function MasterDetailView({ items, config, selected, selectedId, onSelect, renderStatus, renderSubtitleValue, subtitleValue, renderDetails }: Props) {
  return (
    <div className="grid md:grid-cols-[minmax(240px,1fr)_2fr]">
      <ul className="master-detail-view-list border-b md:border-b-0 md:border-r">
        {items.map((item) => (
          <li key={item.id}>
            <button onClick={() => onSelect(item.id)} className={`w-full border-b px-4 py-2.5 text-left hover:bg-surface-hover ${item.id === selectedId ? "border-l-4 border-l-primary bg-accent" : ""}`}>
              <div className="flex min-w-0 items-center font-normal">
                <span className="min-w-0 flex-1 truncate">{item[config.titleKey]}</span>
                <span className="shrink-0"><ServerItemStatus item={item} />{renderStatus(item)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">{config.subtitleKeys.filter((key) => subtitleValue(key, item)).map((key, index) => (
                <span key={key} className="inline-flex items-center gap-1">
                  {index > 0 && <span>·</span>}
                  {renderSubtitleValue(key, item)}
                </span>
              ))}</div>
            </button>
          </li>
        ))}
      </ul>
      <div className="min-w-0 p-4 master-detail-view-details">
        {selected ? (
          <>
            <h3 className="mb-4 text-xl font-semibold">{selected[config.titleKey]}</h3>
            {renderDetails(selected)}
          </>
        ) : <p className="text-muted-foreground">{t("Select an item from the list.")}</p>}
      </div>
    </div>
  );
}
