import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Layers,
  ListChecks,
  Search,
  User,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Tabs } from "../../../components/tabs";
import { Checkbox } from "../components/ui/checkbox";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { ChecklistItemCard } from "../components/ChecklistItemCard";
import { CompactMetaSummary } from "../components/CompactMetaSummary";
import { ProgressBarSegmented } from "../components/ProgressBarSegmented";
import { FindingsPanel } from "../components/FindingsPanel";
import { useFindings } from "../lib/findings-context";
import { findingCounts } from "../lib/findings";
import type { ChecklistItem, ChecklistStatus } from "../lib/audit-data";
import {
  computeAuditProgress,
  computeAuditProgressForAudit,
  isItemEvaluated,
  LIFECYCLE_LABELS,
  STATUS_LABELS,
} from "../lib/audit-logic";
import { useAudits } from "../lib/audit-store";
import { t } from "../../../lib/i18n";

type StatusFilter = "all" | ChecklistStatus;

export interface ChecklistViewProps {
  auditId: string;
  onBack: () => void;
  onNotify?: ((message: string, tone?: "success" | "info" | "error") => void) | undefined;
  canEdit?: boolean;
  canCreateFinding?: boolean;
  findingsEnabled?: boolean;
}

export function ChecklistView({
  auditId,
  onBack,
  onNotify,
  canEdit = true,
  canCreateFinding = true,
  findingsEnabled = true,
}: ChecklistViewProps) {
  const {
    audits,
    laws,
    scopeOptions,
    hydrated,
    updateChecklistItem,
    completeRemainingInLaw,
    updateAuditSummary,
    updateLawNote,
  } = useAudits();

  const [hideEvaluated, setHideEvaluated] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [lawFilter, setLawFilter] = useState<string>("all");
  const [collapsedLawIds, setCollapsedLawIds] = useState<string[]>([]);
  const [findingTargetId, setFindingTargetId] = useState<string | null>(null);
  const { findings } = useFindings();

  const countsForItem = (itemId: string) =>
    findingCounts(
      findings.filter(
        (finding) =>
          finding.compliance_evaluation_id === auditId &&
          finding.compliance_evaluation_requirement_id === itemId,
      ),
    );

  const audit = audits.find((a) => a.id === auditId);

  const groupedByLaw = useMemo(() => {
    if (!audit) return [];
    const map = new Map<
      string,
      { lawId: string; lawCode: string; lawTitle: string; items: ChecklistItem[] }
    >();
    for (const item of audit.items) {
      const existing = map.get(item.lawId);
      if (existing) existing.items.push(item);
      else
        map.set(item.lawId, {
          lawId: item.lawId,
          lawCode: item.lawCode,
          lawTitle: item.lawTitle,
          items: [item],
        });
    }
    return Array.from(map.values());
  }, [audit]);

  if (!audit) {
    if (!hydrated) {
      return (
        <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-muted-foreground">
          {t("Loading evaluation...")}
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-foreground">{t("Evaluation not found")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("It may have been deleted or have an invalid ID.")}
        </p>
        <Button className="mt-4" onClick={onBack}>
          {t("Back to overview")}
        </Button>
      </div>
    );
  }

  const progress = computeAuditProgressForAudit(audit);
  const canChangeAudit = canEdit && !audit.finished && !audit.archived;
  const canChangeFindings = canCreateFinding && !audit.finished && !audit.archived;
  const normalizedQuery = query.trim().toLowerCase();

  const matchesFilter = (item: ChecklistItem) => {
    if (hideEvaluated && isItemEvaluated(item)) return false;
    if (statusFilter === "unanswered" && isItemEvaluated(item)) return false;
    if (statusFilter !== "all" && statusFilter !== "unanswered" && item.status !== statusFilter)
      return false;
    if (lawFilter !== "all" && item.lawId !== lawFilter) return false;
    if (normalizedQuery) {
      const hay =
        `${item.lawCode} ${item.lawTitle} ${item.requirementRef ?? ""} ${item.title} ${item.guidance} ${item.notes}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  };

  const toggleCollapseLaw = (lawId: string) => {
    setCollapsedLawIds((prev) =>
      prev.includes(lawId) ? prev.filter((id) => id !== lawId) : [...prev, lawId],
    );
  };

  const activeLawGroup =
    lawFilter === "all" ? null : groupedByLaw.find((g) => g.lawId === lawFilter);

  const visibleFlatItems = audit.items.filter(matchesFilter);

  const filterOptions: { id: StatusFilter; label: string; count: number }[] = [
    { id: "all", label: t("All"), count: progress.total },
    { id: "unanswered", label: STATUS_LABELS.unanswered, count: progress.unanswered },
    { id: "approved", label: STATUS_LABELS.approved, count: progress.approved },
    { id: "failed", label: STATUS_LABELS.failed, count: progress.failed },
    { id: "remark", label: STATUS_LABELS.remark, count: progress.remark },
    { id: "not_applicable", label: STATUS_LABELS.not_applicable, count: progress.notApplicable },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("Return to overview")}
        </button>

        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="level" className="gap-1">
                {audit.level === "law" ? (
                  <Layers className="h-3 w-3" />
                ) : (
                  <ListChecks className="h-3 w-3" />
                )}
                {audit.level === "law" ? t("Requirement source level") : t("Requirement level")}
              </Badge>
              <Badge variant={progress.lifecycle === "completed" ? "ok" : "outline"}>
                {LIFECYCLE_LABELS[progress.lifecycle]}
              </Badge>
            </div>
            <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">{audit.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {audit.plannedDate}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" />
                <span className="whitespace-pre-wrap">{audit.auditor}</span>
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card px-4 py-3 text-left sm:text-right">
            <p className="text-xs text-muted-foreground">{t("Progress")}</p>
            <p className="text-2xl font-semibold text-foreground ce-num">{progress.percent}%</p>
            <p className="text-xs text-muted-foreground ce-num">
              {t(":evaluated of :total evaluated").replace(":evaluated", String(progress.evaluated)).replace(":total", String(progress.total))}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3 rounded-lg border border-border bg-card p-4">
          <ProgressBarSegmented progress={progress} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <CompactMetaSummary
              audit={audit}
              laws={laws}
              scopeOptions={scopeOptions}
              onSelectLaw={(lawId) => {
                setLawFilter(lawId);
                setCollapsedLawIds((prev) => prev.filter((id) => id !== lawId));
              }}
            />
            {activeLawGroup && (
              <button
                type="button"
                onClick={() => setLawFilter("all")}
                className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-accent px-2 py-1 text-xs font-medium text-accent-foreground cursor-pointer"
              >
                {t("Requirement source")}: {activeLawGroup.lawTitle}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="space-y-2 rounded-lg border border-border bg-card p-4">
        <label htmlFor="audit-summary" className="text-sm font-semibold text-foreground">
          {t("Summary")}
        </label>
        <Textarea
          id="audit-summary"
          rows={2}
          value={audit.summary}
          readOnly={!canChangeAudit}
          onChange={(e) => updateAuditSummary(audit.id, e.target.value)}
          placeholder={t("Describe the overall assessment based on the completed evaluation...")}
        />
      </section>

      {findingsEnabled && (
        <FindingsPanel
          audit={audit}
          targetItemId={findingTargetId}
          onTargetChange={setFindingTargetId}
          onNotify={onNotify}
          canEdit={canChangeFindings}
        />
      )}

      <section className="space-y-4">
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search requirement sources, requirements or notes...")}
                className="h-9 pl-9 text-sm"
              />
            </div>
            {audit.level === "requirement" && groupedByLaw.length > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCollapsedLawIds([])}
                >
                  {t("Expand all")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCollapsedLawIds(groupedByLaw.map((g) => g.lawId))}
                >
                  {t("Collapse all")}
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              label={t("Checkpoint status")}
              value={statusFilter}
              onValueChange={(next) => {
                const selected = filterOptions.find(item => item.id === next);
                if (selected) setStatusFilter(selected.id);
              }}
              items={filterOptions.map(item => ({
                value: item.id,
                label: `${item.label} (${item.count})`,
              }))}
              className="min-w-0 flex-1"
            />

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <Checkbox
                checked={hideEvaluated}
                onCheckedChange={(v) => setHideEvaluated(v === true)}
              />
              {t("Hide assessed items")}
            </label>
          </div>
        </div>

        {visibleFlatItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            {t("No checkpoints match the current filters.")}
          </div>
        ) : audit.level === "law" ? (
          <div className="space-y-3">
            {visibleFlatItems.map((item) => (
              <ChecklistItemCard
                key={item.id}
                item={item}
                level="law"
                laws={laws}
                scopeOptions={scopeOptions}
                onCreateFinding={() => setFindingTargetId(item.id)}
                readOnly={!canChangeAudit}
                canCreateFinding={findingsEnabled && canChangeFindings}
                observationCount={countsForItem(item.id).observations}
                nonconformityCount={countsForItem(item.id).nonconformities}
                onUpdate={(patch) => updateChecklistItem(audit.id, item.id, patch)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {groupedByLaw.map((group) => {
              const visibleInGroup = group.items.filter(matchesFilter);
              if (visibleInGroup.length === 0) return null;
              const groupProgress = computeAuditProgress(group.items);
              const isCollapsed = collapsedLawIds.includes(group.lawId);
              return (
                <div
                  key={group.lawId}
                  className="space-y-3 rounded-lg border border-border bg-muted/40 p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => toggleCollapseLaw(group.lawId)}
                      className="flex items-start gap-2 text-left cursor-pointer"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-primary ce-num">
                            {group.lawCode}
                          </span>
                          <h2 className="text-base font-semibold text-foreground">
                            {group.lawTitle}
                          </h2>
                        </div>
                        <p className="text-xs text-muted-foreground ce-num">
                          {t(":evaluated of :total requirements evaluated (:percent%)")
                            .replace(":evaluated", String(groupProgress.evaluated))
                            .replace(":total", String(groupProgress.total))
                            .replace(":percent", String(groupProgress.percent))}
                        </p>
                      </div>
                    </button>

                    {canChangeAudit && groupProgress.unanswered > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          completeRemainingInLaw(audit.id, group.lawId);
                          onNotify?.(
                            t("Assessed :count requirements in :name.")
                              .replace(":count", String(groupProgress.unanswered)).replace(":name", group.lawTitle),
                            "success",
                          );
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {t("Assess remaining requirements")}
                      </Button>
                    )}
                  </div>

                  {!isCollapsed && (
                    <>
                      <Textarea
                        rows={2}
                        value={audit.lawNotes[group.lawId] ?? ""}
                        readOnly={!canChangeAudit}
                        onChange={(e) => updateLawNote(audit.id, group.lawId, e.target.value)}
                        placeholder={t("Overall note for :name...").replace(":name", group.lawTitle)}
                        aria-label={t("Notes for :name").replace(":name", group.lawTitle)}
                        className="bg-card text-xs"
                      />

                      <div className="space-y-2.5">
                        {visibleInGroup.map((item) => (
                          <ChecklistItemCard
                            key={item.id}
                            item={item}
                            level="requirement"
                            laws={laws}
                            scopeOptions={scopeOptions}
                            onCreateFinding={() => setFindingTargetId(item.id)}
                            readOnly={!canChangeAudit}
                            canCreateFinding={findingsEnabled && canChangeFindings}
                            observationCount={countsForItem(item.id).observations}
                            nonconformityCount={countsForItem(item.id).nonconformities}
                            onUpdate={(patch) => updateChecklistItem(audit.id, item.id, patch)}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
