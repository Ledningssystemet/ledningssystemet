import React from "react";
import type { Item, ServerItemStatus as Status } from "../helpers/types";
import { badgeTone } from "../helpers/tones";
import "../../../../fonts/material-symbols-rounded.css";

function isStatus(value: unknown): value is Status {
  return typeof value === "object" && value !== null
    && "icon" in value && typeof value.icon === "string"
    && "text" in value && (typeof value.text === "string" || value.text === null)
    && "level" in value && (value.level === "info" || value.level === "warning" || value.level === "danger");
}

export function ServerItemStatus({ item, details = false }: { item: Item; details?: boolean }) {
  const status: unknown = item.status;
  if (!isStatus(status)) return null;

  if (details) {
    if (!status.text) return null;
    return (
       <div role="status" className={`ls-item-status-message flex items-center rounded-md px-2 py-2 text-sm ${badgeTone[status.level]}`}>
          <span role="img" aria-label={status.text} title={status.text} className={`ls-item-status-icon ${badgeTone[status.level]}`}>
            <span className="material-symbols-rounded" aria-hidden="true">{status.icon}</span>
          </span>
          {status.text}
       </div>);
  }

  return (
    <span role="img" aria-label={status.text} title={status.text} className={`ls-item-status-icon ${badgeTone[status.level]}`}>
      <span className="material-symbols-rounded" aria-hidden="true">{status.icon}</span>
    </span>
  );
}
