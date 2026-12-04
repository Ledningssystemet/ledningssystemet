import React from "react";
import { ArrowRight, Building2, MapPin, Plus, Wrench } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import type { LawDefinition, ScopeCategory } from "../lib/audit-data";
import { computeAuditProgressForAudit, LIFECYCLE_LABELS } from "../lib/audit-logic";
import type { CoverageMatrixRow, MatrixCell } from "../lib/audit-program";
import { t } from "../../../lib/i18n";

interface ProgramMatrixViewProps {
  rows: CoverageMatrixRow[];
  laws: readonly LawDefinition[];
  onOpenAudit: (auditId: string) => void;
  onPlanAudit: (preset: { scopeId?: string; lawId?: string }) => void;
}

function CategoryIcon({ category }: { category: ScopeCategory | "organization" }) {
  if (category === "location") return <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />;
  if (category === "asset") return <Wrench className="h-3.5 w-3.5 shrink-0 text-primary" />;
  return <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />;
}

function cellTone(state: MatrixCell["highestState"]): string {
  switch (state) {
    case "deviation":
      return "ce-tone-deviation font-semibold";
    case "remark":
      return "ce-tone-partial font-semibold";
    case "completed":
      return "ce-tone-ok font-semibold";
    case "in_progress":
      return "bg-accent text-accent-foreground border-primary/40 font-semibold";
    case "planned":
      return "bg-secondary text-secondary-foreground border-border font-medium";
    default:
      return "bg-background text-muted-foreground/40 border-transparent hover:border-border";
  }
}

export function ProgramMatrixView({
  rows,
  laws,
  onOpenAudit,
  onPlanAudit,
}: ProgramMatrixViewProps) {
  if (rows.length === 0 || laws.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
        {t("No scope objects or requirement sources match the current filters.")}
      </div>
    );
  }

  const lawCoveredCounts = new Map<string, number>();
  for (const law of laws) {
    let count = 0;
    for (const row of rows) {
      const cell = row.cells[law.id];
      if (cell && cell.audits.length > 0) count += 1;
    }
    lawCoveredCounts.set(law.id, count);
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/70">
            <th className="sticky left-0 z-10 min-w-[220px] border-r border-border bg-muted px-3 py-2.5 font-semibold text-foreground">
              {t("Scope \\ Requirement source")}
            </th>
            {laws.map((law) => {
              const count = lawCoveredCounts.get(law.id) ?? 0;
              return (
                <th
                  key={law.id}
                  title={`${law.title} (${law.code}) — ${law.area}`}
                  className="min-w-[82px] border-r border-border px-2 py-2.5 text-center align-bottom font-medium last:border-r-0"
                >
                  <span className="block truncate text-[11px] font-semibold text-foreground ce-num">
                    {law.code}
                  </span>
                  <span className="block max-w-[96px] truncate text-[10px] font-normal text-muted-foreground">
                    {law.title}
                  </span>
                  <span
                    className={`mt-1 inline-block rounded px-1 text-[10px] ce-num ${
                      count === 0 ? "ce-tone-partial" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {count} {count === 1 ? t("scope") : t("scopes")}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row.scope.id} className="hover:bg-muted/30">
              <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2">
                <div className="flex items-center gap-2">
                  <CategoryIcon category={row.scope.category} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{row.scope.name}</p>
                    <p className="text-[10px] text-muted-foreground ce-num">
                      {row.auditCount > 0
                        ? t(":audits eval. · :sources :sourceLabel")
                            .replace(":audits", String(row.auditCount))
                            .replace(":sources", String(row.coveredLawCount))
                            .replace(":sourceLabel", row.coveredLawCount === 1 ? t("requirement source") : t("requirement sources"))
                        : t("Not scheduled")}
                    </p>
                  </div>
                </div>
              </td>

              {laws.map((law) => {
                const cell = row.cells[law.id] ?? { audits: [], highestState: "none" as const };
                const count = cell.audits.length;

                return (
                  <td
                    key={law.id}
                    className="border-r border-border p-1.5 text-center last:border-r-0"
                  >
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label={t(":scope against :source: :count evaluations").replace(
                            /:scope|:source|:count/g,
                            (placeholder) => placeholder === ":scope" ? row.scope.name : placeholder === ":source" ? law.title : String(count),
                          )}
                          className={`mx-auto flex h-8 w-full min-w-[44px] items-center justify-center rounded border text-xs transition-colors cursor-pointer ce-num ${cellTone(
                            cell.highestState,
                          )}`}
                        >
                          {count > 0 ? count : "·"}
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="center" className="w-72 space-y-2.5 p-3">
                        <div>
                          <p className="text-xs font-semibold text-foreground">{row.scope.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {law.title} ({law.code})
                          </p>
                        </div>

                        {count === 0 ? (
                          <div className="space-y-2">
                            <p className="text-xs text-muted-foreground">
                              {t("No planned or ongoing evaluation covers this combination.")}
                            </p>
                            <Button
                              size="sm"
                              className="w-full"
                              onClick={() =>
                                onPlanAudit({
                                  ...(row.scope.category === "organization" ? {} : { scopeId: row.scope.id }),
                                  lawId: law.id,
                                })
                              }
                            >
                              <Plus className="h-3.5 w-3.5" />
                              {t("Plan evaluation")}
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {cell.audits.map((audit) => {
                              const progress = computeAuditProgressForAudit(audit);
                              return (
                                <button
                                  key={audit.id}
                                  type="button"
                                  onClick={() => onOpenAudit(audit.id)}
                                  className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-2 text-left transition-colors hover:border-primary/50 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-foreground">
                                      {audit.title}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground ce-num">
                                      {audit.plannedDate} · {LIFECYCLE_LABELS[progress.lifecycle]} (
                                      {progress.percent}%)
                                    </p>
                                  </div>
                                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </PopoverContent>
                    </Popover>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
