import React, { useMemo, useState } from "react";
import { CalendarRange, Grid3X3, Plus } from "lucide-react";
import { Button } from "../components/ui/button";
import { Tabs } from "../../../components/tabs";
import { Checkbox } from "../components/ui/checkbox";
import { ProgramMatrixView } from "../components/ProgramMatrixView";
import { ProgramTimelineView } from "../components/ProgramTimelineView";
import type { ScopeCategory } from "../lib/audit-data";
import { LIFECYCLE_LABELS, type AuditLifecycle } from "../lib/audit-logic";
import {
  buildCoverageMatrix,
  buildProgramTimeline,
  computeProgramCoverage,
  filterAuditsForProgram,
  getAuditScopeIds,
  getLawAreas,
  WHOLE_ORGANIZATION_SCOPE,
  SCOPE_CATEGORY_LABELS,
  type ProgramScopeOption,
} from "../lib/audit-program";
import { useAudits } from "../lib/audit-store";

type ProgramMode = "timeline" | "matrix";

export interface ProgramViewProps {
  onOpenAudit: (auditId: string) => void;
  onCreateNew: (preset?: { scopeId?: string; lawId?: string }) => void;
  canEdit?: boolean;
  applicableLawIds?: readonly string[];
}

export function ProgramView({
  onOpenAudit,
  onCreateNew,
  canEdit = true,
  applicableLawIds,
}: ProgramViewProps) {
  const { audits, laws, scopeOptions } = useAudits();
  const [view, setView] = useState<ProgramMode>("timeline");
  const [yearFilter, setYearFilter] = useState<number | "all">("all");
  const [lifecycleFilter, setLifecycleFilter] = useState<"all" | AuditLifecycle>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ScopeCategory>("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [onlyGaps, setOnlyGaps] = useState(false);

  const plannedLaws = useMemo(() => {
    const plannedIds = new Set(audits.flatMap((audit) => [
      ...(audit.selectedLawIds ?? []),
      ...audit.items.map((item) => item.lawId),
    ]));
    return laws.filter((law) => plannedIds.has(law.id));
  }, [audits, laws]);
  const coverageLawIds = applicableLawIds ?? laws.map((law) => law.id);
  const allCoverage = useMemo(
    () => computeProgramCoverage(audits, plannedLaws, scopeOptions, coverageLawIds),
    [audits, plannedLaws, scopeOptions, coverageLawIds],
  );
  const areas = useMemo(() => getLawAreas(plannedLaws), [plannedLaws]);

  const filteredAudits = useMemo(
    () => filterAuditsForProgram(audits, { year: yearFilter, lifecycle: lifecycleFilter }),
    [audits, yearFilter, lifecycleFilter],
  );

  const coverage = useMemo(
    () => computeProgramCoverage(filteredAudits, plannedLaws, scopeOptions, coverageLawIds),
    [filteredAudits, plannedLaws, scopeOptions, coverageLawIds],
  );

  const visibleScopes = useMemo(
    () => {
      const plannedIds = new Set(audits.flatMap(getAuditScopeIds));
      const scopes: ProgramScopeOption[] = scopeOptions.filter((s) =>
        plannedIds.has(s.id) && (categoryFilter === "all" || s.category === categoryFilter),
      );
      if (categoryFilter === "all" && audits.some((audit) => getAuditScopeIds(audit).length === 0)) {
        scopes.push(WHOLE_ORGANIZATION_SCOPE);
      }
      return scopes;
    },
    [audits, scopeOptions, categoryFilter],
  );

  const visibleLaws = useMemo(
    () => plannedLaws.filter((l) => areaFilter === "all" || l.area === areaFilter),
    [plannedLaws, areaFilter],
  );

  const timelineRows = useMemo(() => {
    const rows = buildProgramTimeline(filteredAudits, visibleScopes, yearFilter);
    return onlyGaps ? rows.filter((r) => r.totalAudits === 0) : rows;
  }, [filteredAudits, visibleScopes, yearFilter, onlyGaps]);

  const matrixRows = useMemo(() => {
    const rows = buildCoverageMatrix(filteredAudits, visibleScopes, visibleLaws);
    return onlyGaps ? rows.filter((r) => r.coveredLawCount === 0) : rows;
  }, [filteredAudits, visibleScopes, visibleLaws, onlyGaps]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
            Utvärderingsprogram
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Samlad bild av planerade, pågående och avslutade utvärderingars omfattning över tid och
            kravkällor.
          </p>
        </div>
        {canEdit && (
          <Button onClick={() => onCreateNew()}>
            <Plus className="h-4 w-4" />
            Planera ny utvärdering
          </Button>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-3 sm:gap-6 sm:p-5">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Kravkälletäckning</p>
          <p className="mt-1 text-2xl font-semibold text-foreground ce-num">
            {coverage.lawCoveragePercent}%
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground ce-num">
            {coverage.coveredLaws} av {coverage.totalLaws} kravkällor
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Utvärderingar i program</p>
          <p className="mt-1 text-2xl font-semibold text-foreground ce-num">
            {filteredAudits.length}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {yearFilter === "all" ? "alla år" : `år ${yearFilter}`}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Ej täckta kravkällor</p>
          <p className="mt-1 text-2xl font-semibold ce-text-partial ce-num">
            {coverage.uncoveredLawIds.length}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground ce-num">
            kravkällor saknar utvärdering i urvalet
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Tabs
            label="Programvy"
            value={view}
            onValueChange={(next) => {
              if (next === "timeline" || next === "matrix") setView(next);
            }}
            items={[
              { value: "timeline", label: "Årsplan (tidslinje)", icon: CalendarRange },
              { value: "matrix", label: "Täckningsmatris (omfattning × kravkällor)", icon: Grid3X3 },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrera år"
              value={yearFilter === "all" ? "all" : String(yearFilter)}
              onChange={(e) =>
                setYearFilter(e.target.value === "all" ? "all" : Number(e.target.value))
              }
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="all">Alla år</option>
              {allCoverage.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrera status"
              value={lifecycleFilter}
              onChange={(e) => setLifecycleFilter(e.target.value as "all" | AuditLifecycle)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="all">Alla statusar</option>
              <option value="planned">{LIFECYCLE_LABELS.planned}</option>
              <option value="in_progress">{LIFECYCLE_LABELS.in_progress}</option>
              <option value="completed">{LIFECYCLE_LABELS.completed}</option>
            </select>

            <select
              aria-label="Filtrera omfattningskategori"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "all" | ScopeCategory)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="all">All omfattning</option>
              {(Object.keys(SCOPE_CATEGORY_LABELS) as ScopeCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {SCOPE_CATEGORY_LABELS[cat]} ({coverage.byCategory[cat].covered}/
                  {coverage.byCategory[cat].total})
                </option>
              ))}
            </select>

            {view === "matrix" && (
              <select
                aria-label="Filtrera kravkällornas område"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
              >
                <option value="all">Alla områden</option>
                {areas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            )}

            <label className="inline-flex cursor-pointer items-center gap-1.5 pl-1 text-xs font-medium text-foreground">
              <Checkbox checked={onlyGaps} onCheckedChange={(v) => setOnlyGaps(v === true)} />
              Endast luckor
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border ce-tone-ok" />
            Avslutad
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-primary/50 bg-accent" />
            Pågående
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-border bg-secondary" />
            Planerad
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border ce-tone-deviation" />
            Innehåller avvikelse
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border ce-tone-partial" />
            Innehåller observation
          </span>
        </div>

        {view === "timeline" ? (
          <ProgramTimelineView
            rows={timelineRows}
            yearLabel={yearFilter === "all" ? "Alla år" : String(yearFilter)}
            laws={laws}
            onOpenAudit={onOpenAudit}
            onPlanAudit={onCreateNew}
          />
        ) : (
          <ProgramMatrixView
            rows={matrixRows}
            laws={visibleLaws}
            onOpenAudit={onOpenAudit}
            onPlanAudit={onCreateNew}
          />
        )}
      </section>
    </div>
  );
}
