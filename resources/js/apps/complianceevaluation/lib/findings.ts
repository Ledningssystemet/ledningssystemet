import type { Audit } from "./audit-data";
import { t } from "../../../lib/i18n";

/** API model: ComplianceEvaluationFinding; checklist targets may be requirements or sources. */
export interface FindingDraft {
  compliance_evaluation_requirement_id: string;
  department_id: string;
  name: string;
  description: string;
  isnc: boolean;
  scope_ref_id?: string;
}

export interface AuditFinding extends FindingDraft {
  id: string;
  compliance_evaluation_id: string;
  created_at: string;
}

export function createFinding(audit: Audit, draft: FindingDraft, id: string, now: string): AuditFinding {
  if (!audit.items.some((item) => item.id === draft.compliance_evaluation_requirement_id)) {
    throw new Error(t("Select a checkpoint in this evaluation."));
  }
  if (!draft.name.trim()) throw new Error(t("Enter a title for the observation."));
  if (!draft.description.trim()) throw new Error(t("Describe the observation."));
  return {
    ...draft,
    name: draft.name.trim(),
    description: draft.description.trim(),
    id,
    compliance_evaluation_id: audit.id,
    created_at: now,
  };
}

export function findingCounts(findings: readonly AuditFinding[]) {
  return {
    observations: findings.filter((finding) => !finding.isnc).length,
    nonconformities: findings.filter((finding) => finding.isnc).length,
  };
}

/** Only documented writable fields; UI audit ids must be replaced with real API ids before integration. */
export function toRequirementFindingPayload(finding: FindingDraft): FindingDraft {
  return {
    compliance_evaluation_requirement_id: finding.compliance_evaluation_requirement_id,
    department_id: finding.department_id,
    name: finding.name,
    description: finding.description,
    isnc: finding.isnc,
    scope_ref_id: finding.scope_ref_id,
  };
}