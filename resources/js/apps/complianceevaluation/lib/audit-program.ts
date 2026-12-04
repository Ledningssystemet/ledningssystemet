import {
  LAWS,
  SCOPE_OPTIONS,
  type Audit,
  type LawDefinition,
  type ScopeCategory,
  type ScopeOption,
} from "./audit-data";
import { computeAuditProgress, computeAuditProgressForAudit, isItemEvaluated, type AuditLifecycle } from "./audit-logic";
import { t } from "../../../lib/i18n";

export interface AuditLawSummary {
  lawId: string;
  lawCode: string;
  lawTitle: string;
  area: string;
  totalItems: number;
  evaluatedItems: number;
  failedItems: number;
  remarkItems: number;
}

export interface ProgramCoverageSummary {
  totalScopes: number;
  coveredScopes: number;
  uncoveredScopeIds: string[];
  scopeCoveragePercent: number;
  byCategory: Record<ScopeCategory, { total: number; covered: number }>;
  totalLaws: number;
  coveredLaws: number;
  uncoveredLawIds: string[];
  lawCoveragePercent: number;
  years: number[];
}

export interface MatrixCell {
  audits: Audit[];
  highestState: "none" | "planned" | "in_progress" | "completed" | "deviation" | "remark";
}

export type ProgramScopeOption = ScopeOption | {
  id: string;
  category: "organization";
  name: string;
  detail: string;
};

export interface CoverageMatrixRow {
  scope: ProgramScopeOption;
  auditCount: number;
  coveredLawCount: number;
  cells: Record<string, MatrixCell>;
}

export interface TimelineRow {
  scope: ProgramScopeOption;
  quarters: [Audit[], Audit[], Audit[], Audit[]];
  totalAudits: number;
}

export const WHOLE_ORGANIZATION_SCOPE: ProgramScopeOption = {
  id: "__whole_organization__",
  category: "organization",
  get name() { return t("Whole organization"); },
  get detail() { return t("The evaluation has no defined scope."); },
};

export const SCOPE_CATEGORY_LABELS: Record<ScopeCategory, string> = {
  get location() { return t("Locations"); },
  get asset() { return t("Assets"); },
  get process() { return t("Processes"); },
  get department() { return t("Departments"); },
  get informationType() { return t("Information types"); },
  get supplier() { return t("Suppliers"); },
  get processActivity() { return t("Process activities"); },
  get customer() { return t("Customers"); },
};

export const PROGRAM_SCOPE_CATEGORY_LABELS: Record<ScopeCategory | "organization", string> = {
  get location() { return SCOPE_CATEGORY_LABELS.location; },
  get asset() { return SCOPE_CATEGORY_LABELS.asset; },
  get process() { return SCOPE_CATEGORY_LABELS.process; },
  get department() { return SCOPE_CATEGORY_LABELS.department; },
  get informationType() { return SCOPE_CATEGORY_LABELS.informationType; },
  get supplier() { return SCOPE_CATEGORY_LABELS.supplier; },
  get processActivity() { return SCOPE_CATEGORY_LABELS.processActivity; },
  get customer() { return SCOPE_CATEGORY_LABELS.customer; },
  get organization() { return t("Whole organization"); },
};

export function getLawAreas(laws: readonly LawDefinition[] = LAWS): string[] {
  return Array.from(new Set(laws.map((l) => l.area)));
}

export function getAuditScopeIds(audit: Audit): string[] {
  return [...audit.scope.locations, ...audit.scope.assets, ...audit.scope.processes, ...(audit.scope.others ?? [])];
}

export function getAuditLawSummaries(
  audit: Audit,
  laws: readonly LawDefinition[] = LAWS,
): AuditLawSummary[] {
  const lawById = new Map<string, LawDefinition>(laws.map((l) => [l.id, l]));
  const map = new Map<string, AuditLawSummary>();
  for (const item of audit.items) {
    const existing = map.get(item.lawId);
    const evaluated = isItemEvaluated(item) ? 1 : 0;
    const failed = item.status === "failed" ? 1 : 0;
    const remark = item.status === "remark" ? 1 : 0;
    if (existing) {
      existing.totalItems += 1;
      existing.evaluatedItems += evaluated;
      existing.failedItems += failed;
      existing.remarkItems += remark;
    } else {
      const lawDef = lawById.get(item.lawId);
      map.set(item.lawId, {
        lawId: item.lawId,
        lawCode: item.lawCode,
        lawTitle: item.lawTitle,
        area: lawDef?.area ?? t("Other"),
        totalItems: 1,
        evaluatedItems: evaluated,
        failedItems: failed,
        remarkItems: remark,
      });
    }
  }
  if (map.size === 0) {
    for (const lawId of audit.selectedLawIds ?? []) {
      const law = lawById.get(lawId);
      if (!law) continue;
      map.set(lawId, {
        lawId,
        lawCode: law.code,
        lawTitle: law.title,
        area: law.area,
        totalItems: 0,
        evaluatedItems: 0,
        failedItems: 0,
        remarkItems: 0,
      });
    }
  }

  return Array.from(map.values());
}

export function parseAuditDateParts(
  plannedDate: string,
): { year: number; month: number; quarter: 0 | 1 | 2 | 3 } | null {
  const parts = plannedDate.split("-");
  if (parts.length < 2) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 0 || month > 11) return null;
  const quarter = Math.floor(month / 3) as 0 | 1 | 2 | 3;
  return { year, month, quarter };
}

export function computeProgramCoverage(
  audits: Audit[],
  laws: readonly LawDefinition[] = LAWS,
  scopeOptions: readonly ScopeOption[] = SCOPE_OPTIONS,
  applicableLawIds: readonly string[] = laws.map((law) => law.id),
): ProgramCoverageSummary {
  const coveredScopeSet = new Set<string>();
  const coveredLawSet = new Set<string>();
  const uniqueApplicableLawIds = Array.from(new Set(applicableLawIds));
  const yearSet = new Set<number>();

  for (const audit of audits) {
    for (const id of getAuditScopeIds(audit)) coveredScopeSet.add(id);
    for (const lawId of audit.selectedLawIds ?? []) coveredLawSet.add(lawId);
    for (const item of audit.items) coveredLawSet.add(item.lawId);
    const parsed = parseAuditDateParts(audit.plannedDate);
    if (parsed) yearSet.add(parsed.year);
  }

  const byCategory: Record<ScopeCategory, { total: number; covered: number }> = {
    location: { total: 0, covered: 0 },
    asset: { total: 0, covered: 0 },
    process: { total: 0, covered: 0 },
    department: { total: 0, covered: 0 },
    informationType: { total: 0, covered: 0 },
    supplier: { total: 0, covered: 0 },
    processActivity: { total: 0, covered: 0 },
    customer: { total: 0, covered: 0 },
  };

  const uncoveredScopeIds: string[] = [];
  for (const opt of scopeOptions) {
    byCategory[opt.category].total += 1;
    if (coveredScopeSet.has(opt.id)) {
      byCategory[opt.category].covered += 1;
    } else {
      uncoveredScopeIds.push(opt.id);
    }
  }

  const coveredApplicableLawIds = uniqueApplicableLawIds.filter((id) => coveredLawSet.has(id));
  const uncoveredLawIds = uniqueApplicableLawIds.filter((id) => !coveredLawSet.has(id));
  const totalScopes = scopeOptions.length;
  const coveredScopes = totalScopes - uncoveredScopeIds.length;
  const totalLaws = uniqueApplicableLawIds.length;
  const coveredLaws = coveredApplicableLawIds.length;

  return {
    totalScopes,
    coveredScopes,
    uncoveredScopeIds,
    scopeCoveragePercent: totalScopes === 0 ? 0 : Math.round((coveredScopes / totalScopes) * 100),
    byCategory,
    totalLaws,
    coveredLaws,
    uncoveredLawIds,
    lawCoveragePercent: totalLaws === 0 ? 0 : Math.round((coveredLaws / totalLaws) * 100),
    years: Array.from(yearSet).sort((a, b) => a - b),
  };
}

function resolveCellState(audits: Audit[], lawId: string): MatrixCell["highestState"] {
  if (audits.length === 0) return "none";
  let hasCompleted = false;
  let hasInProgress = false;
  let hasRemark = false;
  let hasChecklistData = false;
  for (const audit of audits) {
    const lawItems = audit.items.filter((i) => i.lawId === lawId);
    if (lawItems.length === 0) {
      if (audit.selectedLawIds?.includes(lawId)) {
        hasChecklistData = true;
        if (audit.finished) hasCompleted = true;
      }
      continue;
    }
    hasChecklistData = true;
    if (lawItems.some((i) => i.status === "failed")) return "deviation";
    if (lawItems.some((i) => i.status === "remark")) hasRemark = true;
    const progress = computeAuditProgress(lawItems);
    if (progress.lifecycle === "completed") hasCompleted = true;
    else if (progress.lifecycle === "in_progress") hasInProgress = true;
  }
  if (!hasChecklistData) return "none";
  if (hasRemark) return "remark";
  if (hasCompleted) return "completed";
  if (hasInProgress) return "in_progress";
  return "planned";
}

export function buildCoverageMatrix(
  audits: Audit[],
  scopes: readonly ProgramScopeOption[],
  laws: readonly LawDefinition[],
): CoverageMatrixRow[] {
  return scopes.map((scope) => {
    const matchingAudits = audits.filter((audit) => {
      const auditScopeIds = getAuditScopeIds(audit);
      return scope.category === "organization"
        ? auditScopeIds.length === 0
        : auditScopeIds.includes(scope.id);
    });
    const cells: Record<string, MatrixCell> = {};
    let coveredLawCount = 0;

    for (const law of laws) {
      const cellAudits = matchingAudits.filter((a) =>
        a.items.some((i) => i.lawId === law.id) || a.selectedLawIds?.includes(law.id),
      );
      if (cellAudits.length > 0) coveredLawCount += 1;
      cells[law.id] = {
        audits: cellAudits,
        highestState: resolveCellState(cellAudits, law.id),
      };
    }

    return {
      scope,
      auditCount: matchingAudits.length,
      coveredLawCount,
      cells,
    };
  });
}

export function buildProgramTimeline(
  audits: Audit[],
  scopes: readonly ProgramScopeOption[],
  yearFilter: number | "all",
): TimelineRow[] {
  const scopedAudits = audits.filter((audit) => {
    if (yearFilter === "all") return true;
    const parsed = parseAuditDateParts(audit.plannedDate);
    return parsed?.year === yearFilter;
  });

  return scopes.map((scope) => {
    const quarters: [Audit[], Audit[], Audit[], Audit[]] = [[], [], [], []];
    let totalAudits = 0;

    for (const audit of scopedAudits) {
      const auditScopeIds = getAuditScopeIds(audit);
      if (scope.category === "organization" ? auditScopeIds.length > 0 : !auditScopeIds.includes(scope.id)) {
        continue;
      }
      const parsed = parseAuditDateParts(audit.plannedDate);
      const q = parsed?.quarter ?? 0;
      quarters[q].push(audit);
      totalAudits += 1;
    }

    for (const bucket of quarters) {
      bucket.sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));
    }

    return { scope, quarters, totalAudits };
  });
}

export function filterAuditsForProgram(
  audits: Audit[],
  options: { year: number | "all"; lifecycle: "all" | AuditLifecycle },
): Audit[] {
  return audits.filter((audit) => {
    if (options.year !== "all") {
      const parsed = parseAuditDateParts(audit.plannedDate);
      if (parsed?.year !== options.year) return false;
    }
    if (options.lifecycle !== "all") {
      if (computeAuditProgressForAudit(audit).lifecycle !== options.lifecycle) return false;
    }
    return true;
  });
}
