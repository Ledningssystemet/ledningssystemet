import React, { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { INITIAL_AUDITS, type Audit } from "./audit-data";
import {
  createFinding,
  toRequirementFindingPayload,
  type AuditFinding,
  type FindingDraft,
} from "./findings";
import { createId } from "./utils";
import { t } from "../../../lib/i18n";

interface FindingsContextValue {
  findings: AuditFinding[];
  departments: { id: string; name: string }[];
  saveFinding: (audit: Audit, draft: FindingDraft, existingId?: string) => Promise<AuditFinding>;
  deleteFinding: (id: string) => Promise<void>;
}

export interface FindingsProviderProps {
  children: ReactNode;
  initialAudits?: Audit[];
  initialFindings?: AuditFinding[];
  onSaveFinding?: (
    finding: AuditFinding,
    payload: FindingDraft,
    isUpdate: boolean,
  ) => AuditFinding | void | Promise<AuditFinding | void>;
  onDeleteFinding?: (findingId: string) => void | Promise<void>;
  departments?: { id: string; name: string }[];
}

const FindingsContext = createContext<FindingsContextValue | null>(null);

function deriveInitialDemoFindings(audits: Audit[]): AuditFinding[] {
  return audits.flatMap((audit) =>
    audit.items
      .filter((item) => item.status === "failed")
      .map((item) => ({
        id: `demo-finding-${item.id}`,
        compliance_evaluation_id: audit.id,
        compliance_evaluation_requirement_id: item.id,
        department_id: "",
        name: item.title,
        description: item.notes,
        isnc: true,
        created_at: audit.createdAt,
      })),
  );
}

export function FindingsProvider({
  children,
  initialAudits = INITIAL_AUDITS,
  initialFindings,
  onSaveFinding,
  onDeleteFinding,
  departments = [],
}: FindingsProviderProps) {
  const [findings, setFindings] = useState<AuditFinding[]>(() =>
    initialFindings ?? deriveInitialDemoFindings(initialAudits),
  );

  useEffect(() => {
    setFindings(initialFindings ?? deriveInitialDemoFindings(initialAudits));
  }, [initialAudits, initialFindings]);

  const saveFinding = useCallback(
    async (audit: Audit, draft: FindingDraft, existingId?: string): Promise<AuditFinding> => {
      const existing = findings.find(
        (finding) => finding.id === existingId && finding.compliance_evaluation_id === audit.id,
      );
      if (existingId && !existing) throw new Error(t("The observation was not found."));
      const next = createFinding(
        audit,
        draft,
        existing?.id ?? createId("finding"),
        existing?.created_at ?? new Date().toISOString(),
      );
      const callbackFinding = await onSaveFinding?.(
        next,
        toRequirementFindingPayload(next),
        Boolean(existing),
      );
      const saved = callbackFinding || next;
      setFindings((previous) =>
        existing
          ? previous.map((finding) => (finding.id === existing.id ? saved : finding))
          : [...previous, saved],
      );
      return saved;
    },
    [findings, onSaveFinding],
  );

  const deleteFinding = useCallback(
    async (id: string) => {
      await onDeleteFinding?.(id);
      setFindings((previous) => previous.filter((finding) => finding.id !== id));
    },
    [onDeleteFinding],
  );

  return (
    <FindingsContext.Provider value={{ findings, departments, saveFinding, deleteFinding }}>
      {children}
    </FindingsContext.Provider>
  );
}

export function useFindings() {
  const context = useContext(FindingsContext);
  if (!context) throw new Error("FindingsProvider is missing.");
  return context;
}
