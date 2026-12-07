import {
  LAWS,
  SCOPE_OPTIONS,
  type Audit,
  type AuditLevel,
  type AuditScope,
  type ChecklistItem,
  type ChecklistStatus,
  type LawDefinition,
  type ScopeOption,
} from "./audit-data";
import type { AuditFinding } from "./findings";
import { createId } from "./utils";
import { t } from "../../../lib/i18n";

export type AuditLifecycle = "planned" | "in_progress" | "completed";

export interface AuditProgress {
  total: number;
  evaluated: number;
  approved: number;
  failed: number;
  remark: number;
  completedFailed: number;
  completedRemark: number;
  notApplicable: number;
  unanswered: number;
  percent: number;
  lifecycle: AuditLifecycle;
}

export const STATUS_LABELS: Record<ChecklistStatus, string> = {
  get approved() { return t("Approved"); },
  get failed() { return t("Nonconformity"); },
  get remark() { return t("Observation"); },
  get not_applicable() { return t("Not applicable"); },
  get unanswered() { return t("Not assessed"); },
};

export const LIFECYCLE_LABELS: Record<AuditLifecycle, string> = {
  get in_progress() { return t("In progress"); },
  get planned() { return t("Planned"); },
  get completed() { return t("Completed"); },
};

export function isItemEvaluated(item: ChecklistItem): boolean {
  return (
    !(item.applicable ?? item.status !== "not_applicable") ||
    (item.evaluated ?? item.status !== "unanswered")
  );
}

export function deriveChecklistItem(
  item: ChecklistItem,
  findings: readonly AuditFinding[],
): ChecklistItem {
  const applicable = item.applicable ?? item.status !== "not_applicable";
  const evaluated = item.evaluated ?? item.status !== "unanswered";
  const status: ChecklistStatus = findings.some((finding) => finding.isnc)
    ? "failed"
    : findings.length > 0
      ? "remark"
      : !applicable
        ? "not_applicable"
        : evaluated
          ? "approved"
          : "unanswered";
  return { ...item, applicable, evaluated, status };
}

export function deriveAudits(audits: Audit[], findings: readonly AuditFinding[]): Audit[] {
  return audits.map((audit) => ({
    ...audit,
    items: audit.items.map((item) =>
      deriveChecklistItem(
        item,
        findings.filter(
          (finding) =>
            finding.compliance_evaluation_id === audit.id &&
            finding.compliance_evaluation_requirement_id === item.id,
        ),
      ),
    ),
  }));
}

export function computeAuditProgress(
  items: ChecklistItem[],
  statistics?: Audit["statistics"],
): AuditProgress {
  if (statistics) {
    const total = statistics.requirements;
    const evaluated = statistics.pass + statistics.fail + statistics.na;
    return {
      total,
      evaluated,
      approved: statistics.pass,
      failed: statistics.fail,
      remark: 0,
      completedFailed: statistics.fail,
      completedRemark: 0,
      notApplicable: statistics.na,
      unanswered: statistics.open,
      percent: total === 0 ? 0 : Math.round((evaluated / total) * 100),
      lifecycle: total > 0 && evaluated === total ? "completed" : evaluated > 0 ? "in_progress" : "planned",
    };
  }
  let approved = 0;
  let failed = 0;
  let remark = 0;
  let completedFailed = 0;
  let completedRemark = 0;
  let evaluated = 0;
  let notApplicable = 0;
  let unanswered = 0;

  for (const item of items) {
    const done = isItemEvaluated(item);
    if (done) evaluated++;
    else unanswered++;
    if (item.status === "approved") approved++;
    else if (item.status === "failed") {
      failed++;
      if (done) completedFailed++;
    } else if (item.status === "remark") {
      remark++;
      if (done) completedRemark++;
    } else if (item.status === "not_applicable") notApplicable++;
  }

  const total = items.length;
  const percent = total === 0 ? 0 : Math.round((evaluated / total) * 100);
  const lifecycle: AuditLifecycle =
    total > 0 && evaluated === total ? "completed" : evaluated > 0 ? "in_progress" : "planned";

  return {
    total,
    evaluated,
    approved,
    failed,
    remark,
    completedFailed,
    completedRemark,
    notApplicable,
    unanswered,
    percent,
    lifecycle,
  };
}

export function computeAuditProgressForAudit(audit: Audit): AuditProgress {
  const progress = computeAuditProgress(audit.items, audit.items.length > 0 ? undefined : audit.statistics);
  if (audit.finished === undefined) return progress;
  return {
    ...progress,
    lifecycle: audit.finished ? "completed" : progress.lifecycle === "completed" ? "in_progress" : progress.lifecycle,
  };
}

export function computeOverallProgress(audits: Audit[]) {
  let totalItems = 0;
  let evaluatedItems = 0;
  let failedItems = 0;
  let inProgress = 0;
  let planned = 0;
  let completed = 0;

  for (const audit of audits) {
    const p = computeAuditProgressForAudit(audit);
    totalItems += p.total;
    evaluatedItems += p.evaluated;
    failedItems += p.failed;
    if (p.lifecycle === "completed") completed++;
    else if (p.lifecycle === "in_progress") inProgress++;
    else planned++;
  }

  const percent = totalItems === 0 ? 0 : Math.round((evaluatedItems / totalItems) * 100);
  return {
    totalAudits: audits.length,
    inProgress,
    planned,
    completed,
    totalItems,
    evaluatedItems,
    failedItems,
    percent,
  };
}

export function buildChecklistItems(
  level: AuditLevel,
  selectedLawIds: string[],
  selectedRequirementIds: string[],
  laws: readonly LawDefinition[] = LAWS,
): ChecklistItem[] {
  const lawSet = new Set(selectedLawIds);
  const reqSet = new Set(selectedRequirementIds);
  const items: ChecklistItem[] = [];

  if (level === "law") {
    for (const law of laws) {
      if (!lawSet.has(law.id)) continue;
      items.push({
        id: createId(`item-${law.id}`),
        lawId: law.id,
        lawCode: law.code,
        lawTitle: law.title,
        sourceDescription: law.summary,
        sourceRequirements: law.requirements,
        title: law.title,
        guidance: law.summary,
        status: "unanswered",
        notes: "",
      });
    }
    return items;
  }

  for (const law of laws) {
    for (const req of law.requirements) {
      if (!reqSet.has(req.id)) continue;
      items.push({
        id: createId(`item-${req.id}`),
        lawId: law.id,
        lawCode: law.code,
        lawTitle: law.title,
        requirementId: req.id,
        requirementRef: req.ref,
        requirementApplicable: req.applicable,
        governance: req.governance,
        controls: req.controls,
        title: req.title,
        guidance: req.guidance,
        status: "unanswered",
        notes: "",
      });
    }
  }

  return items;
}

export function countScopeSelections(scope: AuditScope): number {
  return scope.locations.length + scope.assets.length + scope.processes.length + (scope.others?.length ?? 0);
}

export function getScopeOptionsForAudit(
  scope: AuditScope,
  scopeOptions: readonly ScopeOption[] = SCOPE_OPTIONS,
): ScopeOption[] {
  const ids = new Set([...scope.locations, ...scope.assets, ...scope.processes, ...(scope.others ?? [])]);
  return scopeOptions.filter((opt) => ids.has(opt.id));
}

export function getScopeOptionById(
  id: string | undefined,
  scopeOptions: readonly ScopeOption[] = SCOPE_OPTIONS,
): ScopeOption | undefined {
  if (!id) return undefined;
  return scopeOptions.find((opt) => opt.id === id);
}

export interface NewAuditValidationInput {
  title: string;
  auditor: string;
  plannedDate: string;
  level: AuditLevel;
  selectedLawIds: string[];
  scope: AuditScope;
}

export function validateNewAudit(input: NewAuditValidationInput): string | null {
  if (input.title.trim().length < 2) return t("Enter a name for the evaluation (at least 2 characters).");
  if (input.auditor.trim().length < 2) return t("Enter the responsible evaluator or participant.");
  if (!input.plannedDate) return t("Select a start date for the evaluation.");
  if (input.selectedLawIds.length === 0) {
    return t("Select at least one requirement source to evaluate.");
  }
  return null;
}
