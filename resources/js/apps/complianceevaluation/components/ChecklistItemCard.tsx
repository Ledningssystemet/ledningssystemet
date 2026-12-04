import React from "react";
import { AlertTriangle, MessageSquare, Plus } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Textarea } from "./ui/textarea";
import { ExpandableDescription } from "./ExpandableDescription";
import {
  LAWS,
  type AuditLevel,
  type ChecklistItem,
  type LawDefinition,
  type ScopeOption,
} from "../lib/audit-data";
import { STATUS_LABELS } from "../lib/audit-logic";
import type { ChecklistItemPatch } from "../lib/audit-store";
import { t } from "../../../lib/i18n";

interface ChecklistItemCardProps {
  item: ChecklistItem;
  level: AuditLevel;
  laws?: readonly LawDefinition[];
  scopeOptions: readonly ScopeOption[];
  onUpdate: (patch: ChecklistItemPatch) => void;
  onCreateFinding: () => void;
  observationCount: number;
  nonconformityCount: number;
  readOnly?: boolean;
  canCreateFinding?: boolean;
}

export function ChecklistItemCard({
  item,
  level,
  laws = LAWS,
  onUpdate,
  onCreateFinding,
  observationCount,
  nonconformityCount,
  readOnly = false,
  canCreateFinding = true,
}: ChecklistItemCardProps) {
  const lawDef = level === "law" ? laws.find((l) => l.id === item.lawId) : undefined;

  const statusBadgeVariant =
    item.status === "approved"
      ? "ok"
      : item.status === "failed"
        ? "deviation"
        : item.status === "remark"
          ? "partial"
          : item.status === "not_applicable"
            ? "na"
            : "outline";

  return (
    <div className="rounded-lg border border-border bg-card p-4 transition-colors">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground ce-num">
              {item.requirementRef ?? item.lawCode}
            </span>
            <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
          </div>
          <ExpandableDescription text={item.guidance} className="text-xs leading-relaxed text-muted-foreground" />
        </div>

        <Badge variant={statusBadgeVariant} className="shrink-0 self-start">
          {STATUS_LABELS[item.status]}
        </Badge>
      </div>

      {lawDef && (
        <div className="mt-3 rounded-md bg-muted/60 px-3 py-2">
          <p className="text-xs font-medium text-muted-foreground">{t("Key requirements in the requirement source (guidance):")}</p>
          <ul className="mt-1 space-y-0.5 text-xs text-foreground">
            {lawDef.requirements.map((req) => (
              <li key={req.id}>
                <span className="font-medium ce-num">{req.ref}</span> — {req.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-4" role="group" aria-label={t("Evaluation")}>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <Checkbox
              checked={item.applicable !== false && item.evaluated === true}
              disabled={readOnly}
              onCheckedChange={(checked) =>
                onUpdate({ evaluated: checked === true, applicable: true })
              }
            />
            {t("Assessed")}
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <Checkbox
              checked={item.applicable === false}
              disabled={readOnly}
              onCheckedChange={(checked) =>
                onUpdate({ applicable: checked !== true, evaluated: checked === true })
              }
            />
            {t("Not applicable")}
          </label>
        </div>

      </div>

      <div className="mt-3">
        <Textarea
          rows={2}
          value={item.notes}
          readOnly={readOnly}
          onChange={(e) => onUpdate({ notes: e.target.value })}
          placeholder={t("Notes, evidence or description of nonconformity...")}
          aria-label={t("Notes for :name").replace(":name", item.title)}
          className="text-xs"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-3 text-xs">
          {observationCount > 0 && (
            <span className="inline-flex items-center gap-1 ce-text-partial">
              <MessageSquare className="h-3.5 w-3.5" />
              {observationCount} {t("observations")}
            </span>
          )}
          {nonconformityCount > 0 && (
            <span className="inline-flex items-center gap-1 ce-text-deviation">
              <AlertTriangle className="h-3.5 w-3.5" />
              {nonconformityCount} {t("nonconformities")}
            </span>
          )}
        </div>
        {canCreateFinding && (
          <Button type="button" size="sm" variant="outline" onClick={onCreateFinding}>
            <Plus className="h-3.5 w-3.5" />
            {t("Add observation")}
          </Button>
        )}
      </div>
    </div>
  );
}
