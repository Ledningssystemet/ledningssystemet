import React from "react";
import { Building2, MapPin, Plus, Wrench } from "lucide-react";
import { Button } from "./ui/button";
import { LAWS, type Audit, type LawDefinition, type ScopeCategory } from "../lib/audit-data";
import { computeAuditProgressForAudit } from "../lib/audit-logic";
import { t } from "../../../lib/i18n";
import {
  getAuditLawSummaries,
  parseAuditDateParts,
  PROGRAM_SCOPE_CATEGORY_LABELS,
  type TimelineRow,
} from "../lib/audit-program";

interface ProgramTimelineViewProps {
  rows: TimelineRow[];
  yearLabel: string;
  laws?: readonly LawDefinition[];
  onOpenAudit: (auditId: string) => void;
  onPlanAudit: (preset: { scopeId?: string; lawId?: string }) => void;
}

const QUARTERS = [
  { label: "Q1", months: "Jan–Mar" },
  { label: "Q2", months: "Apr–Jun" },
  { label: "Q3", months: "Jul–Sep" },
  { label: "Q4", months: "Oct–Dec" },
] as const;

const CATEGORY_ORDER = Object.keys(PROGRAM_SCOPE_CATEGORY_LABELS) as (ScopeCategory | "organization")[];

function CategoryIcon({ category }: { category: ScopeCategory | "organization" }) {
  if (category === "location") return <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />;
  if (category === "asset") return <Wrench className="h-3.5 w-3.5 shrink-0 text-primary" />;
  return <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />;
}

function AuditPill({
  audit,
  laws,
  onOpenAudit,
}: {
  audit: Audit;
  laws: readonly LawDefinition[];
  onOpenAudit: (auditId: string) => void;
}) {
  const progress = computeAuditProgressForAudit(audit);
  const lawCount = getAuditLawSummaries(audit, laws).length;

  const toneClass =
    progress.failed > 0
      ? "ce-tone-deviation"
      : progress.remark > 0
        ? "ce-tone-partial"
        : progress.lifecycle === "completed"
          ? "ce-tone-ok"
          : progress.lifecycle === "in_progress"
            ? "border-primary/40 bg-accent text-accent-foreground"
            : "border-border bg-card text-foreground hover:border-primary/50";

  return (
    <button
      type="button"
      onClick={() => onOpenAudit(audit.id)}
      className={`block w-full rounded-md border px-2 py-1.5 text-left transition-colors cursor-pointer ${toneClass}`}
    >
      <p className="truncate text-xs font-medium leading-tight">{audit.title}</p>
      <p className="mt-0.5 flex items-center justify-between gap-2 text-[11px] opacity-80 ce-num">
        <span className="shrink-0 whitespace-nowrap">{audit.plannedDate.slice(5)}</span>
        <span className="truncate whitespace-nowrap">
          {lawCount} {lawCount === 1 ? t("requirement source") : t("requirement sources")} · {progress.percent}%
        </span>
      </p>
    </button>
  );
}

export function ProgramTimelineView({
  rows,
  yearLabel,
  laws = LAWS,
  onOpenAudit,
  onPlanAudit,
}: ProgramTimelineViewProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
        {t("No scope objects match the current filters.")}
      </div>
    );
  }

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    rows: rows.filter((r) => r.scope.category === category),
  })).filter((g) => g.rows.length > 0);

  const selectedYear = /^\d{4}$/.test(yearLabel) ? Number(yearLabel) : null;
  let firstQuarter: number | null = null;
  let lastQuarter: number | null = null;
  for (const row of rows) {
    for (const bucket of row.quarters) {
      for (const audit of bucket) {
        const date = parseAuditDateParts(audit.plannedDate);
        if (date) {
          const quarter = date.year * 4 + date.quarter;
          firstQuarter = firstQuarter === null ? quarter : Math.min(firstQuarter, quarter);
          lastQuarter = lastQuarter === null ? quarter : Math.max(lastQuarter, quarter);
        }
      }
    }
  }
  const startQuarter = firstQuarter ?? (selectedYear === null ? null : selectedYear * 4);
  const endQuarter = lastQuarter ?? (selectedYear === null ? null : selectedYear * 4 + 3);
  const columns = startQuarter !== null && endQuarter !== null
    ? Array.from({ length: endQuarter - startQuarter + 1 }, (_, offset) => {
        const quarter = startQuarter + offset;
        const index = quarter % 4;
        return { ...QUARTERS[index], year: Math.floor(quarter / 4), index };
      })
    : QUARTERS.map((quarter, index) => ({ ...quarter, year: null, index }));
  const gridStyle = { gridTemplateColumns: `220px repeat(${columns.length}, minmax(160px, 1fr))` };

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <div style={{ minWidth: `${220 + columns.length * 160}px` }}>
        <div className="grid border-b border-border bg-muted/70 text-xs font-semibold text-muted-foreground" style={gridStyle}>
          <div className="px-4 py-2.5">{t("Scope")} ({yearLabel})</div>
          {columns.map((q) => (
            <div key={`${q.year}-${q.label}`} className="border-l border-border px-3 py-2.5">
              <span className="text-foreground">{q.label}{q.year !== null ? ` ${q.year}` : ""}</span>
              <span className="ml-1.5 font-normal">{t(q.months)}</span>
            </div>
          ))}
        </div>

        {grouped.map((group) => (
          <div key={group.category}>
            <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-1.5 text-xs font-semibold text-foreground">
              <CategoryIcon category={group.category} />
              <span>{PROGRAM_SCOPE_CATEGORY_LABELS[group.category]}</span>
              <span className="font-normal text-muted-foreground ce-num">
                ({group.rows.filter((r) => r.totalAudits > 0).length}/{group.rows.length} {t("covered")})
              </span>
            </div>

            <div className="divide-y divide-border">
              {group.rows.map((row) => {
                const isGap = row.totalAudits === 0;
                const buckets = columns.map((column, columnIndex) => {
                  const audits = columnIndex === 0 && column.index !== 0
                    ? [...row.quarters[column.index], ...row.quarters[0].filter((audit) => !parseAuditDateParts(audit.plannedDate))]
                    : row.quarters[column.index];
                  return audits.filter((audit) => {
                    const date = parseAuditDateParts(audit.plannedDate);
                    return date ? date.year === column.year : columnIndex === 0;
                  });
                });
                return (
                  <div
                    key={row.scope.id}
                    className={`grid ${isGap ? "ce-tone-partial-soft" : ""}`}
                    style={gridStyle}
                  >
                    <div className="flex flex-col gap-0.5 px-4 py-2.5">
                      <span className="truncate text-xs font-medium text-foreground">
                        {row.scope.name}
                      </span>
                      <span className="truncate text-[11px] text-muted-foreground">
                        {row.scope.detail}
                      </span>
                      {isGap && (
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-[11px] font-medium ce-text-partial">
                            {t("Not scheduled")}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-1.5 text-[11px]"
                            onClick={() =>
                              onPlanAudit(
                                row.scope.category === "organization" ? {} : { scopeId: row.scope.id },
                              )
                            }
                          >
                            <Plus className="h-3 w-3" />
                            {t("Plan")}
                          </Button>
                        </div>
                      )}
                    </div>

                    {buckets.map((bucket, idx) => (
                      <div
                        key={`${row.scope.id}-q${idx}`}
                        className="flex flex-col gap-1.5 border-l border-border p-2"
                      >
                        {bucket.length === 0 ? (
                          <span className="text-center text-xs text-muted-foreground/40">–</span>
                        ) : (
                          bucket.map((audit) => (
                            <AuditPill
                              key={audit.id}
                              audit={audit}
                              laws={laws}
                              onOpenAudit={onOpenAudit}
                            />
                          ))
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
