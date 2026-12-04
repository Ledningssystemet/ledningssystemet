import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  INITIAL_AUDITS,
  LAWS,
  SCOPE_OPTIONS,
  type Audit,
  type AuditLevel,
  type AuditScope,
  type LawDefinition,
  type ScopeOption,
} from "./audit-data";
import { buildChecklistItems, deriveAudits, isItemEvaluated } from "./audit-logic";
import { useFindings } from "./findings-context";
import { createId } from "./utils";
import { t } from "../../../lib/i18n";

const DEFAULT_STORAGE_KEY = "ledningssystemet.compliance_evaluation.v1";

export interface ChecklistItemPatch {
  evaluated?: boolean;
  applicable?: boolean;
  notes?: string;
  scopeRefId?: string;
}

export interface CreateAuditPayload {
  title: string;
  description: string;
  auditor: string;
  plannedDate: string;
  level: AuditLevel;
  selectedLawIds: string[];
  scope: AuditScope;
}

export type EditAuditPayload = Pick<
  Audit,
  "title" | "description" | "auditor" | "plannedDate" | "scope" | "level" | "selectedLawIds"
>;

export interface AuditStoreCallbacks {
  onCreateAudit?: (audit: Audit, payload: CreateAuditPayload) => Audit | void | Promise<Audit | void>;
  onDeleteAudit?: (auditId: string) => void | Promise<void>;
  onSetAuditState?: (auditId: string, patch: { finished?: boolean; archived?: boolean }) => void | Promise<void>;
  onEditAudit?: (auditId: string, patch: EditAuditPayload) => Audit | void | Promise<Audit | void>;
  onRegenerateAudit?: (audit: Audit) => Audit | Promise<Audit>;
  onUpdateChecklistItem?: (
    auditId: string,
    itemId: string,
    patch: ChecklistItemPatch,
  ) => void | Promise<void>;
  onCompleteRemainingInLaw?: (auditId: string, lawId: string) => void | Promise<void>;
  onUpdateAuditSummary?: (auditId: string, summary: string) => void | Promise<void>;
  onUpdateLawNote?: (auditId: string, lawId: string, note: string) => void | Promise<void>;
}

export interface AuditStoreContextValue {
  audits: Audit[];
  laws: readonly LawDefinition[];
  scopeOptions: readonly ScopeOption[];
  hydrated: boolean;
  createAudit: (payload: CreateAuditPayload) => Promise<Audit>;
  deleteAudit: (auditId: string) => Promise<void>;
  setAuditState: (auditId: string, patch: { finished?: boolean; archived?: boolean }) => Promise<void>;
  editAudit: (auditId: string, patch: EditAuditPayload) => Promise<void>;
  regenerateAudit: (auditId: string) => Promise<void>;
  updateChecklistItem: (auditId: string, itemId: string, patch: ChecklistItemPatch) => void;
  completeRemainingInLaw: (auditId: string, lawId: string) => void;
  updateAuditSummary: (auditId: string, summary: string) => void;
  updateLawNote: (auditId: string, lawId: string, note: string) => void;
}

const AuditStoreContext = createContext<AuditStoreContextValue | null>(null);

function readStoredAudits(storageKey: string, fallback: Audit[]): Audit[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Audit[]) : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredAudits(storageKey: string, audits: Audit[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(audits));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export interface EvaluationStoreProviderProps extends AuditStoreCallbacks {
  children: ReactNode;
  initialAudits?: Audit[];
  laws?: readonly LawDefinition[];
  scopeOptions?: readonly ScopeOption[];
  persistToLocalStorage?: boolean;
  storageKey?: string;
}

export function EvaluationStoreProvider({
  children,
  initialAudits = INITIAL_AUDITS,
  laws = LAWS,
  scopeOptions = SCOPE_OPTIONS,
  persistToLocalStorage = true,
  storageKey = DEFAULT_STORAGE_KEY,
  onCreateAudit,
  onDeleteAudit,
  onSetAuditState,
  onEditAudit,
  onRegenerateAudit,
  onUpdateChecklistItem,
  onCompleteRemainingInLaw,
  onUpdateAuditSummary,
  onUpdateLawNote,
}: EvaluationStoreProviderProps) {
  const [audits, setAudits] = useState<Audit[]>(initialAudits);
  const [hydrated, setHydrated] = useState(!persistToLocalStorage);
  const { findings } = useFindings();
  const evaluatedAudits = useMemo(() => deriveAudits(audits, findings), [audits, findings]);

  useEffect(() => {
    if (!persistToLocalStorage) {
      setAudits(initialAudits);
      setHydrated(true);
      return;
    }
    setAudits(readStoredAudits(storageKey, initialAudits));
    setHydrated(true);
  }, [initialAudits, persistToLocalStorage, storageKey]);

  const persist = useCallback(
    (updater: (prev: Audit[]) => Audit[]) => {
      setAudits((prev) => {
        const next = updater(prev);
        if (persistToLocalStorage) {
          writeStoredAudits(storageKey, next);
        }
        return next;
      });
    },
    [persistToLocalStorage, storageKey],
  );

  const createAudit = useCallback(
    async (payload: CreateAuditPayload): Promise<Audit> => {
      const items = buildChecklistItems(
        payload.level,
        payload.selectedLawIds,
        laws.flatMap((law) => law.requirements.map((requirement) => requirement.id)),
        laws,
      );
      const newAudit: Audit = {
        id: createId("aud"),
        title: payload.title.trim(),
        description: payload.description.trim(),
        auditor: payload.auditor.trim(),
        plannedDate: payload.plannedDate,
        createdAt: new Date().toISOString(),
        level: payload.level,
        scope: payload.scope,
        summary: "",
        lawNotes: {},
        items,
      };
      const callbackAudit = await onCreateAudit?.(newAudit, payload);
      const savedAudit = callbackAudit || newAudit;
      persist((prev) => [savedAudit, ...prev]);
      return savedAudit;
    },
    [laws, onCreateAudit, persist],
  );

  const deleteAudit = useCallback(
    async (auditId: string) => {
      await onDeleteAudit?.(auditId);
      persist((prev) => prev.filter((a) => a.id !== auditId));
    },
    [onDeleteAudit, persist],
  );

  const setAuditState = useCallback(
    async (auditId: string, patch: { finished?: boolean; archived?: boolean }) => {
      await onSetAuditState?.(auditId, patch);
      persist((prev) => prev.map((audit) => audit.id === auditId ? { ...audit, ...patch } : audit));
    },
    [onSetAuditState, persist],
  );

  const editAudit = useCallback(
    async (auditId: string, patch: EditAuditPayload) => {
      const saved = await onEditAudit?.(auditId, patch);
      persist((prev) => prev.map((audit) => audit.id === auditId ? saved || { ...audit, ...patch } : audit));
    },
    [onEditAudit, persist],
  );

  const regenerateAudit = useCallback(
    async (auditId: string) => {
      const audit = evaluatedAudits.find((entry) => entry.id === auditId);
      if (!audit) throw new Error(t("The evaluation was not found."));
      if (!onRegenerateAudit) throw new Error(t("Regeneration is not available."));
      const updated = await onRegenerateAudit(audit);
      persist((prev) => prev.map((entry) => entry.id === auditId ? updated : entry));
    },
    [evaluatedAudits, onRegenerateAudit, persist],
  );

  const updateChecklistItem = useCallback(
    (auditId: string, itemId: string, patch: ChecklistItemPatch) => {
      persist((prev) =>
        prev.map((audit) => {
          if (audit.id !== auditId) return audit;
          return {
            ...audit,
            items: audit.items.map((item) => {
              if (item.id !== itemId) return item;
              const next = {
                ...item,
                evaluated: patch.evaluated ?? item.evaluated ?? item.status !== "unanswered",
                applicable: patch.applicable ?? item.applicable ?? item.status !== "not_applicable",
                notes: patch.notes ?? item.notes,
                updatedAt: new Date().toISOString(),
              };
              if (patch.scopeRefId !== undefined) {
                if (patch.scopeRefId === "") {
                  delete next.scopeRefId;
                } else {
                  next.scopeRefId = patch.scopeRefId;
                }
              }
              return next;
            }),
          };
        }),
      );
      void onUpdateChecklistItem?.(auditId, itemId, patch);
    },
    [onUpdateChecklistItem, persist],
  );

  const completeRemainingInLaw = useCallback(
    (auditId: string, lawId: string) => {
      const now = new Date().toISOString();
      persist((prev) =>
        prev.map((audit) => {
          if (audit.id !== auditId) return audit;
          return {
            ...audit,
            items: audit.items.map((item) =>
              item.lawId === lawId && !isItemEvaluated(item)
                ? { ...item, evaluated: true, applicable: true, updatedAt: now }
                : item,
            ),
          };
        }),
      );
      void onCompleteRemainingInLaw?.(auditId, lawId);
    },
    [onCompleteRemainingInLaw, persist],
  );

  const updateAuditSummary = useCallback(
    (auditId: string, summary: string) => {
      persist((prev) => prev.map((a) => (a.id === auditId ? { ...a, summary } : a)));
      void onUpdateAuditSummary?.(auditId, summary);
    },
    [onUpdateAuditSummary, persist],
  );

  const updateLawNote = useCallback(
    (auditId: string, lawId: string, note: string) => {
      persist((prev) =>
        prev.map((a) =>
          a.id === auditId ? { ...a, lawNotes: { ...a.lawNotes, [lawId]: note } } : a,
        ),
      );
      void onUpdateLawNote?.(auditId, lawId, note);
    },
    [onUpdateLawNote, persist],
  );

  const value = useMemo<AuditStoreContextValue>(
    () => ({
      audits: evaluatedAudits,
      laws,
      scopeOptions,
      hydrated,
      createAudit,
      deleteAudit,
      setAuditState,
      editAudit,
      regenerateAudit,
      updateChecklistItem,
      completeRemainingInLaw,
      updateAuditSummary,
      updateLawNote,
    }),
    [
      evaluatedAudits,
      laws,
      scopeOptions,
      hydrated,
      createAudit,
      deleteAudit,
      setAuditState,
      editAudit,
      regenerateAudit,
      updateChecklistItem,
      completeRemainingInLaw,
      updateAuditSummary,
      updateLawNote,
    ],
  );

  return createElement(AuditStoreContext.Provider, { value }, children);
}

export function useAudits() {
  const ctx = useContext(AuditStoreContext);
  if (!ctx) throw new Error("EvaluationStoreProvider is missing.");
  return ctx;
}
