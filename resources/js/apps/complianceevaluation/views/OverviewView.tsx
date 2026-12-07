import React, { useState } from "react";
import {
  ArrowRight,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock,
  Layers,
  ListChecks,
  Plus,
  FileText,
  Pencil,
  Trash2,
  User,
  Package, LucideIcon,
} from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Tabs } from "../../../components/tabs";
import { CompactMetaSummary } from "../components/CompactMetaSummary";
import { ProgressBarSegmented } from "../components/ProgressBarSegmented";
import { ExpandableDescription } from "../../../components/ui";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { ScopeSelector } from "../components/ScopeSelector";
import { LawRequirementSelector } from "../components/LawRequirementSelector";
import { useFindings } from "../lib/findings-context";
import type { Audit, AuditLevel, AuditScope, LawDefinition, ScopeOption } from "../lib/audit-data";
import {
  computeAuditProgressForAudit,
  computeOverallProgress,
  LIFECYCLE_LABELS,
  type AuditLifecycle,
} from "../lib/audit-logic";
import { useAudits } from "../lib/audit-store";
import { t } from "../../../lib/i18n";

type TabFilter = "archived" | AuditLifecycle;

function canEditEvaluationPlan(audit: Audit, hasFindings: boolean, canRegenerate: boolean): boolean {
  return canRegenerate &&
    computeAuditProgressForAudit(audit).evaluated === 0 &&
    !hasFindings &&
    !audit.summary.trim() &&
    audit.items.every((item) => !item.notes.trim()) &&
    Object.values(audit.lawNotes).every((note) => !note.trim());
}

export interface OverviewViewProps {
  onOpenAudit: (auditId: string) => void;
  onOpenProgram: () => void;
  onCreateNew: () => void;
  onNotify?: (message: string, tone?: "success" | "info" | "error") => void;
  onLoadReport?: (auditId: string) => Promise<{ markdown: string; html: string }>;
  onLoadCatalog?: () => Promise<{ laws: readonly LawDefinition[]; scopeOptions: readonly ScopeOption[] }>;
  canRegenerate?: boolean;
  canEdit?: boolean;
}

export function OverviewView({
  onOpenAudit,
  onOpenProgram,
  onCreateNew,
  onNotify,
  onLoadReport,
  onLoadCatalog,
  canRegenerate = false,
  canEdit = true,
}: OverviewViewProps) {
  const { audits, laws, scopeOptions, deleteAudit, setAuditState, editAudit, regenerateAudit } = useAudits();
  const { findings } = useFindings();
  const [tab, setTab] = useState<TabFilter>("in_progress");
  const [report, setReport] = useState<{ markdown: string; html: string } | null>(null);
  const [reportLoadingId, setReportLoadingId] = useState<string | null>(null);
  const [deletingAudit, setDeletingAudit] = useState<Audit | null>(null);
  const [editDraft, setEditDraft] = useState<{
    audit: Audit;
    title: string;
    description: string;
    auditor: string;
    plannedDate: string;
    level: AuditLevel;
    selectedLawIds: string[];
    scope: AuditScope;
  } | null>(null);
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [finishingId, setFinishingId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const [editLaws, setEditLaws] = useState<readonly LawDefinition[]>(laws);
  const [editScopeOptions, setEditScopeOptions] = useState<readonly ScopeOption[]>(scopeOptions);

  const activeAudits = audits.filter((audit) => !audit.archived);
  const overall = computeOverallProgress(activeAudits);

  const filteredAudits = audits.filter((audit) => {
    if (tab === "archived") return Boolean(audit.archived);
    if (audit.archived) return false;
    return computeAuditProgressForAudit(audit).lifecycle === tab;
  });

  const tabs: { id: TabFilter; label: string; count: number, icon: LucideIcon}[] = [
    { id: "in_progress", label: t("In progress"), count: overall.inProgress, icon: Clock },
    { id: "planned", label: t("Planned evaluations"), count: overall.planned, icon: Calendar },
    { id: "completed", label: t("Completed evaluations"), count: overall.completed, icon: CheckCircle2 },
    { id: "archived", label: t("Archived evaluations"), count: audits.length - activeAudits.length, icon: Package },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">{t("Evaluations")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Overview of planned, ongoing and completed compliance evaluations.")}
          </p>
        </div>
        {canEdit && (
          <Button onClick={onCreateNew}>
            <Plus className="h-4 w-4" />
            {t("Create new evaluation")}
          </Button>
        )}
      </section>

      <section className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-3 sm:gap-6 sm:p-5">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("Evaluation status")}</p>
          <p className="mt-1 text-2xl font-semibold text-foreground ce-num">{overall.percent}%</p>
          <p className="mt-0.5 text-xs text-muted-foreground ce-num">
            {t(":evaluated of :total checkpoints").replace(":evaluated", String(overall.evaluatedItems)).replace(":total", String(overall.totalItems))}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("In progress")}</p>
          <p className="mt-1 text-2xl font-semibold text-primary ce-num">{overall.inProgress}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("active evaluations")}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("Completed evaluations")}</p>
          <p className="mt-1 text-2xl font-semibold ce-text-ok ce-num">{overall.completed}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("100% evaluated")}</p>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <CalendarRange className="h-4 w-4 text-primary" />
            {t("Evaluation program")}
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={onOpenProgram}>
          {t("View evaluation program")}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </section>

      <section className="space-y-4">
        <Tabs
          label={t("Evaluation status")}
          value={tab}
          onValueChange={(next) => {
            const selected = tabs.find(item => item.id === next);
            if (selected) setTab(selected.id);
          }}
          items={tabs.map(item => ({ value: item.id, label: `${item.label} (${item.count})`, icon: item.icon }))}
          className="border-b border-border pb-3"
        />

        {filteredAudits.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
            <p className="text-sm font-medium text-foreground">{t("No evaluations in this view.")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Create a new evaluation at requirement source or requirement level to get started.")}
            </p>
            {canEdit && (
              <Button size="sm" className="mt-4" onClick={onCreateNew}>
                <Plus className="h-4 w-4" />
                {t("Create evaluation")}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAudits.map((audit) => {
              const progress = computeAuditProgressForAudit(audit);
              const auditFindings = findings.filter((finding) => finding.compliance_evaluation_id === audit.id);
              const canChangeAudit = canEdit && !audit.finished && !audit.archived;
              const canRegenerateChecklist = canChangeAudit &&
                canEditEvaluationPlan(audit, auditFindings.length > 0, canRegenerate);
              const lifecycleVariant =
                progress.lifecycle === "completed"
                  ? "ok"
                  : progress.lifecycle === "in_progress"
                    ? "level"
                    : "na";

              return (
                <article
                  key={audit.id}
                  className="rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/40"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="level" className="gap-1 font-medium">
                          {audit.level === "law" ? (
                            <Layers className="h-3 w-3" />
                          ) : (
                            <ListChecks className="h-3 w-3" />
                          )}
                          {audit.level === "law" ? t("Requirement source level") : t("Requirement level")}
                        </Badge>
                        <Badge variant={lifecycleVariant} className="gap-1 font-medium">
                          {progress.lifecycle === "completed" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {LIFECYCLE_LABELS[progress.lifecycle]}
                        </Badge>
                      </div>
                      <h2 className="text-lg font-semibold text-foreground">
                        <button
                          type="button"
                          onClick={() => onOpenAudit(audit.id)}
                          className="text-left hover:text-primary hover:underline cursor-pointer"
                        >
                          {audit.title}
                        </button>
                      </h2>
                      {audit.description && (
                        <ExpandableDescription text={audit.description} className="text-sm text-muted-foreground" />
                      )}
                    </div>

                    <div className="flex shrink-0 items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0.5">
                      <span className="text-2xl font-semibold text-foreground ce-num">
                        {progress.percent}%
                      </span>
                      <span className="text-xs text-muted-foreground ce-num">
                        {progress.evaluated} / {progress.total}{" "}
                        {audit.level === "law" ? (progress.total === 1 ? t("requirement source") : t("requirement sources")) : t("requirements")}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <ProgressBarSegmented progress={progress} />
                  </div>

                  <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {audit.plannedDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5" />
                        <span className="whitespace-pre-wrap">{audit.auditor}</span>
                      </span>
                      <CompactMetaSummary
                        audit={audit}
                        laws={laws}
                        scopeOptions={scopeOptions}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-1 lg:grid-cols-3">
                      {canChangeAudit && (
                        <>
                          {canRegenerateChecklist && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={regeneratingId === audit.id}
                              onClick={async () => {
                                setRegeneratingId(audit.id);
                                try {
                                  await regenerateAudit(audit.id);
                                  onNotify?.(t("The checklist has been regenerated."), "success");
                                } catch (error) {
                                  onNotify?.(error instanceof Error ? error.message : t("The checklist could not be regenerated."), "error");
                                } finally {
                                  setRegeneratingId(null);
                                }
                              }}
                            >
                              {regeneratingId === audit.id ? t("Generating...") : t("Regenerate checklist")}
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={loadingEditId === audit.id}
                            onClick={async () => {
                              setLoadingEditId(audit.id);
                              setEditError("");
                              try {
                                const catalog = await onLoadCatalog?.();
                                if (catalog) {
                                  setEditLaws(catalog.laws);
                                  setEditScopeOptions(catalog.scopeOptions);
                                }
                                setEditDraft({
                                  audit,
                                  title: audit.title,
                                  description: audit.description,
                                  auditor: audit.auditor,
                                  plannedDate: audit.plannedDate,
                                  level: audit.level,
                                  selectedLawIds: audit.selectedLawIds ?? [],
                                  scope: audit.scope,
                                });
                              } catch (error) {
                                onNotify?.(error instanceof Error ? error.message : t("The catalog could not be loaded."), "error");
                              } finally {
                                setLoadingEditId(null);
                              }
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                            {loadingEditId === audit.id ? t("Loading...") : t("Edit")}
                          </Button>
                          <Button
                            size="sm"
                            disabled={finishingId === audit.id || progress.total === 0 || progress.unanswered > 0}
                            onClick={async () => {
                              setFinishingId(audit.id);
                              try {
                                await setAuditState(audit.id, { finished: true });
                                onNotify?.(t("The evaluation has been completed."), "success");
                              } catch (error) {
                                onNotify?.(error instanceof Error ? error.message : t("The evaluation could not be completed."), "error");
                              } finally {
                                setFinishingId(null);
                              }
                            }}
                          >
                            {finishingId === audit.id ? t("Completing...") : t("Complete evaluation")}
                          </Button>
                        </>
                      )}
                      {canEdit && audit.finished && (
                        <Button variant="outline" size="sm" onClick={async () => {
                          try {
                            await setAuditState(audit.id, { archived: !audit.archived });
                            onNotify?.(audit.archived ? t("The evaluation has been restored.") : t("The evaluation has been archived."), "success");
                          } catch (error) {
                            onNotify?.(error instanceof Error ? error.message : t("Archiving failed."), "error");
                          }
                        }}>
                          <Package className="h-4 w-4" />
                          {audit.archived ? t("Restore") : t("Archive")}
                        </Button>
                      )}
                      {canEdit && <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive"
                        onClick={() => setDeletingAudit(audit)}
                        aria-label={t("Remove :name").replace(":name", audit.title)}
                      >
                        <Trash2 className="h-4 w-4" />
                        {t("Delete")}
                      </Button>}
                      {onLoadReport && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reportLoadingId === audit.id}
                          onClick={async () => {
                            setReportLoadingId(audit.id);
                            try {
                              setReport(await onLoadReport(audit.id));
                            } catch (error) {
                              onNotify?.(error instanceof Error ? error.message : t("The report could not be loaded."), "error");
                            } finally {
                              setReportLoadingId(null);
                            }
                          }}
                        >
                          <FileText className="h-4 w-4" />
                          {reportLoadingId === audit.id ? t("Loading report...") : t("Generate report")}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenAudit(audit.id)}
                      >
                        {t("Open")}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      <Dialog open={report !== null} onOpenChange={(open) => { if (!open) setReport(null); }}>
        <DialogContent className="ce-report-dialog max-h-[90vh] overflow-y-auto sm:max-w-xl" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>{t("Evaluation report")}</DialogTitle></DialogHeader>
          {report && <div className="ce-report-content" dangerouslySetInnerHTML={{ __html: report.html }} />}
          <DialogFooter>
            <Button type="button" onClick={() => {
              document.body.classList.add("ce-print-report");
              window.addEventListener("afterprint", () => document.body.classList.remove("ce-print-report"), { once: true });
              window.print();
            }}>{t("Print")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={editDraft !== null} onOpenChange={(open) => { if (!open && !editSaving) setEditDraft(null); }}>
        <DialogContent className="ce-edit-dialog max-h-[90vh] overflow-y-auto sm:max-w-xl" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>{t("Edit evaluation")}</DialogTitle></DialogHeader>
          {editDraft && <form className="space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            if (
              editDraft.title.trim().length < 2 ||
              editDraft.auditor.trim().length < 2 ||
              !editDraft.plannedDate ||
              editDraft.selectedLawIds.length === 0
            ) {
              setEditError(t("Enter a name, evaluator, start date and at least one requirement source."));
              return;
            }
            setEditSaving(true);
            setEditError("");
            try {
              await editAudit(editDraft.audit.id, {
                title: editDraft.title.trim(),
                description: editDraft.description,
                auditor: editDraft.auditor.trim(),
                plannedDate: editDraft.plannedDate,
                level: editDraft.level,
                selectedLawIds: editDraft.selectedLawIds,
                scope: editDraft.scope,
              });
              setEditDraft(null);
              onNotify?.(t("The evaluation has been updated."), "success");
            } catch (error) {
              setEditError(error instanceof Error ? error.message : t("The evaluation could not be saved."));
            } finally {
              setEditSaving(false);
            }
          }}>
            <label className="block text-sm">{t("Name")}<Input required value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} /></label>
            <label className="block text-sm">{t("Description")}<Textarea rows={3} value={editDraft.description} onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })} /></label>
            <label className="block text-sm">{t("Evaluator / participants")}<Textarea required rows={2} value={editDraft.auditor} onChange={(e) => setEditDraft({ ...editDraft, auditor: e.target.value })} /></label>
            <label className="block text-sm">{t("Start date")}<Input required type="date" value={editDraft.plannedDate} onChange={(e) => setEditDraft({ ...editDraft, plannedDate: e.target.value })} /></label>
            {canEditEvaluationPlan(
              editDraft.audit,
              findings.some((finding) => finding.compliance_evaluation_id === editDraft.audit.id),
              canRegenerate,
            ) ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium">{t("Requirement sources and requirement level")}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t("Select which requirement sources to include and whether the checklist should contain all requirements or one checkpoint per source.")}
                  </p>
                </div>
                <LawRequirementSelector
                  laws={editLaws}
                  selectedLawIds={editDraft.selectedLawIds}
                  onChangeLaws={(selectedLawIds) => setEditDraft({ ...editDraft, selectedLawIds })}
                />
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={editDraft.level === "requirement"}
                    onChange={(event) => setEditDraft({
                      ...editDraft,
                      level: event.target.checked ? "requirement" : "law",
                    })}
                  />
                  <span>
                    {t("Include all requirements from selected requirement sources")}
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {t("Uncheck to assess each requirement source as a single checkpoint.")}
                    </span>
                  </span>
                </label>
              </div>
            ) : (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                {t("Requirement sources, requirement level and scope cannot be changed after the evaluation has started.")}
              </p>
            )}
            {canEditEvaluationPlan(
              editDraft.audit,
              findings.some((finding) => finding.compliance_evaluation_id === editDraft.audit.id),
              canRegenerate,
            ) ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t("Scope (optional)")}</p>
                <ScopeSelector scopeOptions={editScopeOptions} scope={editDraft.scope} onChange={(scope) => setEditDraft({ ...editDraft, scope })} limitListHeight={false} />
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t("Scope")}</p>
                <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  {t("The scope cannot be changed after the evaluation has started.")}
                </p>
              </div>
            )}
            {editError && <p role="alert" className="ce-text-deviation">{editError}</p>}
            <DialogFooter><Button type="submit" disabled={editSaving}>{editSaving ? t("Saving...") : t("Save")}</Button></DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={deletingAudit !== null}
        onOpenChange={(open) => { if (!open) setDeletingAudit(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete evaluation?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('Evaluation ":name" will be permanently deleted.')
                .replace(":name", deletingAudit?.title ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!deletingAudit) return;
                void deleteAudit(deletingAudit.id).then(() => {
                  onNotify?.(t('Deleted ":title"').replace(":title", deletingAudit.title), "success");
                }).catch((error) => {
                  onNotify?.(
                    error instanceof Error ? error.message : t("The evaluation could not be deleted."),
                    "error",
                  );
                });
                setDeletingAudit(null);
              }}
            >
              {t("Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
