import React, { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardCheck, CalendarRange } from "lucide-react";
import { Tabs } from "../../components/tabs";
import PageLoading from "../../components/pageloading";
import { t } from "../../lib/i18n";
import "../../../css/utilities.css";
import { INITIAL_AUDITS, LAWS, SCOPE_OPTIONS, type Audit, type LawDefinition, type ScopeOption } from "./lib/audit-data";
import { EvaluationStoreProvider, type AuditStoreCallbacks } from "./lib/audit-store";
import { FindingsProvider } from "./lib/findings-context";
import type { AuditFinding, FindingDraft } from "./lib/findings";
import { getApiErrorMessage } from "./lib/api";
import { OverviewView } from "./views/OverviewView";
import { ProgramView } from "./views/ProgramView";
import { NewEvaluationView, type NewEvaluationPreset } from "./views/NewEvaluationView";
import { ChecklistView } from "./views/ChecklistView";
import "./complianceevaluation.scss";

export type ComplianceEvaluationView = "overview" | "program" | "new" | "detail";

export interface ComplianceEvaluationProps extends AuditStoreCallbacks {
  /** Initial evaluations. Defaults to built-in sample data when omitted. */
  initialAudits?: Audit[];
  /** Initial observations/findings. Derived from failed sample items when omitted. */
  initialFindings?: AuditFinding[];
  departments?: { id: string; name: string }[];
  canEdit?: boolean;
  canCreateFinding?: boolean;
  findingsEnabled?: boolean;
  /** Catalog of requirement sources and requirements. Defaults to the built-in Swedish catalog. */
  laws?: readonly LawDefinition[];
  /** Catalog of scope options (locations, assets, processes). Defaults to built-in catalog. */
  scopeOptions?: readonly ScopeOption[];
  /** Starting view inside the module. Defaults to "overview". */
  initialView?: ComplianceEvaluationView;
  /** Evaluation ID to open directly when initialView is "detail". */
  initialAuditId?: string;
  /** Render the module's top navigation bar. Defaults to true. */
  showHeader?: boolean;
  /** Accessible label for the top navigation. Defaults to the translated "Evaluation". */
  title?: string;
  /** Persist local edits to localStorage. Set false when syncing with a backend API. */
  persistToLocalStorage?: boolean;
  /** Custom localStorage key when persistToLocalStorage is enabled. */
  storageKey?: string;
  /** Default auditor name prefilled in the new evaluation form. */
  defaultAuditor?: string;
  /** Additional CSS class on the module wrapper element. */
  className?: string;
  /** Optional callback fired whenever an observation/nonconformity is created or updated. */
  onSaveFinding?: (
    finding: AuditFinding,
    payload: FindingDraft,
    isUpdate: boolean,
  ) => AuditFinding | void | Promise<AuditFinding | void>;
  /** Optional callback fired when an observation/nonconformity is deleted. */
  onDeleteFinding?: (findingId: string) => void | Promise<void>;
  /** Optional callback for host toast/notification integration. */
  onNotify?: (message: string, tone?: "success" | "info" | "error") => void;
  /** Optional callback fired whenever the active internal view changes. */
  onViewChange?: (view: ComplianceEvaluationView, auditId?: string) => void;
  onLoadCatalog?: () => Promise<void>;
  onLoadProgram?: () => Promise<string[]>;
  onLoadCatalogData?: () => Promise<{ laws: readonly LawDefinition[]; scopeOptions: readonly ScopeOption[] }>;
  onLoadReport?: (auditId: string) => Promise<{ markdown: string; html: string }>;
}

export function ComplianceEvaluation({
  initialAudits = INITIAL_AUDITS,
  initialFindings,
  departments,
  canEdit = true,
  canCreateFinding = true,
  findingsEnabled = true,
  laws = LAWS,
  scopeOptions = SCOPE_OPTIONS,
  initialView = "overview",
  initialAuditId,
  showHeader = true,
  title = t("Evaluation"),
  persistToLocalStorage = true,
  storageKey,
  defaultAuditor,
  className = "",
  onCreateAudit,
  onDeleteAudit,
  onSetAuditState,
  onEditAudit,
  onRegenerateAudit,
  onUpdateChecklistItem,
  onCompleteRemainingInLaw,
  onUpdateAuditSummary,
  onUpdateLawNote,
  onSaveFinding,
  onDeleteFinding,
  onNotify,
  onViewChange,
  onLoadCatalog,
  onLoadProgram,
  onLoadCatalogData,
  onLoadReport,
}: ComplianceEvaluationProps) {
  const [view, setView] = useState<ComplianceEvaluationView>(
    initialView === "detail" && initialAuditId ? "detail" : initialView,
  );
  const [activeAuditId, setActiveAuditId] = useState<string | null>(initialAuditId ?? null);
  const [newPreset, setNewPreset] = useState<NewEvaluationPreset | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [programLoaded, setProgramLoaded] = useState(false);
  const [applicableLawIds, setApplicableLawIds] = useState<string[]>();
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const notify = useCallback(
    (message: string, tone: "success" | "info" | "error" = "success") => {
      if (onNotify) {
        onNotify(message, tone);
        return;
      }
      setNotice(message);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => setNotice(null), 3500);
    },
    [onNotify],
  );

  function reportUpdateError<Args extends unknown[]>(
    callback: ((...args: Args) => void | Promise<void>) | undefined,
  ) {
    if (!callback) return undefined;
    return async (...args: Args) => {
      try {
        await callback(...args);
      } catch (error) {
        notify(getApiErrorMessage(error), "error");
      }
    };
  }

  const goOverview = useCallback(() => {
    setView("overview");
    setActiveAuditId(null);
    setNewPreset(undefined);
    onViewChange?.("overview");
  }, [onViewChange]);

  const goProgram = useCallback(() => {
    const loadProgram: (() => Promise<string[] | void>) | undefined =
      onLoadProgram ?? onLoadCatalog;
    if (!programLoaded && loadProgram && (onLoadProgram || !catalogLoaded)) {
      setCatalogLoading(true);
      void loadProgram().then((sourceIds) => {
        setProgramLoaded(true);
        if (sourceIds) setApplicableLawIds(sourceIds);
        if (!onLoadProgram) setCatalogLoaded(true);
        setView("program");
        setActiveAuditId(null);
        setNewPreset(undefined);
        onViewChange?.("program");
      }).catch((error) => {
        notify(getApiErrorMessage(error), "error");
      }).finally(() => setCatalogLoading(false));
      return;
    }
    setView("program");
    setActiveAuditId(null);
    setNewPreset(undefined);
    onViewChange?.("program");
  }, [catalogLoaded, programLoaded, onLoadProgram, onLoadCatalog, onViewChange, notify]);

  const goNew = useCallback(
    (preset?: NewEvaluationPreset) => {
      const openForm = () => {
        setNewPreset(preset);
        setView("new");
        setActiveAuditId(null);
        onViewChange?.("new");
      };
      if (!catalogLoaded && onLoadCatalog) {
        setCatalogLoading(true);
        void onLoadCatalog().then(() => {
          setCatalogLoaded(true);
          openForm();
        }).catch((error) => {
          notify(getApiErrorMessage(error), "error");
        }).finally(() => setCatalogLoading(false));
        return;
      }
      openForm();
    },
    [catalogLoaded, onLoadCatalog, onViewChange, notify],
  );

  const goDetail = useCallback(
    (auditId: string) => {
      setActiveAuditId(auditId);
      setView("detail");
      onViewChange?.("detail", auditId);
    },
    [onViewChange],
  );

  const storeProps = {
    initialAudits,
    laws,
    scopeOptions,
    persistToLocalStorage,
    ...(storageKey !== undefined ? { storageKey } : {}),
    ...(onCreateAudit ? { onCreateAudit } : {}),
    ...(onDeleteAudit ? { onDeleteAudit } : {}),
    ...(onSetAuditState ? { onSetAuditState } : {}),
    ...(onEditAudit ? { onEditAudit } : {}),
    ...(onRegenerateAudit ? { onRegenerateAudit } : {}),
    ...(onUpdateChecklistItem ? { onUpdateChecklistItem: reportUpdateError(onUpdateChecklistItem) } : {}),
    ...(onCompleteRemainingInLaw ? { onCompleteRemainingInLaw: reportUpdateError(onCompleteRemainingInLaw) } : {}),
    ...(onUpdateAuditSummary ? { onUpdateAuditSummary: reportUpdateError(onUpdateAuditSummary) } : {}),
    ...(onUpdateLawNote ? { onUpdateLawNote: reportUpdateError(onUpdateLawNote) } : {}),
  };

  const findingsProps = {
    initialAudits,
    ...(departments !== undefined ? { departments } : {}),
    ...(initialFindings !== undefined ? { initialFindings } : {}),
    ...(onSaveFinding ? { onSaveFinding } : {}),
    ...(onDeleteFinding ? { onDeleteFinding } : {}),
  };

  return (
    <FindingsProvider {...findingsProps}>
      <EvaluationStoreProvider {...storeProps}>
        <div className={`ce-module flex min-h-full flex-col ${className}`}>
          {showHeader && (
            <header className="border-b border-border">
              <div className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
                <Tabs
                  label={title}
                  value={view === "program" ? "program" : view === "new" ? "new" : "overview"}
                  onValueChange={(next) => next === "program" ? goProgram() : goOverview()}
                  items={[
                    { value: "overview", label: t("Overview"), icon: ClipboardCheck, disabled: catalogLoading },
                    { value: "program", label: t("Evaluation program"), icon: CalendarRange, disabled: catalogLoading },
                  ]}
                />
              </div>
            </header>
          )}

          {catalogLoading && <PageLoading />}
          <div className="flex-1">
            {view === "overview" && (
              <OverviewView
                onOpenAudit={goDetail}
                onOpenProgram={goProgram}
                onCreateNew={() => goNew()}
                onNotify={notify}
                {...(onLoadReport ? { onLoadReport } : {})}
                {...(onLoadCatalogData ? { onLoadCatalog: onLoadCatalogData } : {})}
                canRegenerate={Boolean(onRegenerateAudit)}
                canEdit={canEdit}
              />
            )}
            {view === "program" && (
              <ProgramView
                onOpenAudit={goDetail}
                onCreateNew={goNew}
                canEdit={canEdit}
                {...(applicableLawIds ? { applicableLawIds } : {})}
              />
            )}
            {view === "new" && canEdit && (
              <NewEvaluationView
                {...(newPreset ? { preset: newPreset } : {})}
                {...(defaultAuditor !== undefined ? { defaultAuditor } : {})}
                onBack={goOverview}
                onCreated={goDetail}
                onNotify={notify}
              />
            )}
            {view === "detail" && activeAuditId && (
              <ChecklistView
                auditId={activeAuditId}
                onBack={goOverview}
                onNotify={notify}
                canEdit={canEdit}
                canCreateFinding={canCreateFinding}
                findingsEnabled={findingsEnabled}
              />
            )}
          </div>

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-4 right-4 z-50 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-lg"
            >
              {notice}
            </div>
          )}
        </div>
      </EvaluationStoreProvider>
    </FindingsProvider>
  );
}

export default ComplianceEvaluation;

export { OverviewView, type OverviewViewProps } from "./views/OverviewView";
export { ProgramView, type ProgramViewProps } from "./views/ProgramView";
export {
  NewEvaluationView,
  type NewEvaluationPreset,
  type NewEvaluationViewProps,
} from "./views/NewEvaluationView";
export { ChecklistView, type ChecklistViewProps } from "./views/ChecklistView";

export {
  EvaluationStoreProvider,
  useAudits,
  type AuditStoreCallbacks,
  type AuditStoreContextValue,
  type ChecklistItemPatch,
  type CreateAuditPayload,
  type EvaluationStoreProviderProps,
} from "./lib/audit-store";
export {
  FindingsProvider,
  useFindings,
  type FindingsProviderProps,
} from "./lib/findings-context";
export {
  INITIAL_AUDITS,
  LAWS,
  SCOPE_OPTIONS,
  type Audit,
  type AuditLevel,
  type AuditScope,
  type ChecklistItem,
  type ChecklistStatus,
  type LawDefinition,
  type LawRequirement,
  type ScopeCategory,
  type ScopeOption,
} from "./lib/audit-data";
export {
  buildChecklistItems,
  computeAuditProgress,
  computeOverallProgress,
  countScopeSelections,
  deriveAudits,
  deriveChecklistItem,
  getScopeOptionById,
  getScopeOptionsForAudit,
  isItemEvaluated,
  LIFECYCLE_LABELS,
  STATUS_LABELS,
  validateNewAudit,
  type AuditLifecycle,
  type AuditProgress,
  type NewAuditValidationInput,
} from "./lib/audit-logic";
export {
  buildCoverageMatrix,
  buildProgramTimeline,
  computeProgramCoverage,
  filterAuditsForProgram,
  getAuditLawSummaries,
  getAuditScopeIds,
  getLawAreas,
  parseAuditDateParts,
  SCOPE_CATEGORY_LABELS,
  type AuditLawSummary,
  type CoverageMatrixRow,
  type MatrixCell,
  type ProgramCoverageSummary,
  type TimelineRow,
} from "./lib/audit-program";
export {
  createFinding,
  findingCounts,
  toRequirementFindingPayload,
  type AuditFinding,
  type FindingDraft,
} from "./lib/findings";
