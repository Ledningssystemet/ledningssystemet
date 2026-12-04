import React, { useState, type FormEvent } from "react";
import { AlertTriangle, MessageSquare, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Switch } from "./ui/switch";
import { ExpandableDescription } from "./ExpandableDescription";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import type { Audit } from "../lib/audit-data";
import { findingCounts, type AuditFinding, type FindingDraft } from "../lib/findings";
import { useFindings } from "../lib/findings-context";
import { useAudits } from "../lib/audit-store";
import { getScopeOptionsForAudit } from "../lib/audit-logic";
import { t } from "../../../lib/i18n";

interface FindingsPanelProps {
  audit: Audit;
  targetItemId: string | null;
  onTargetChange: (id: string | null) => void;
  onNotify?: ((message: string, tone?: "success" | "info" | "error") => void) | undefined;
  canEdit?: boolean;
}

export function FindingsPanel({
  audit,
  targetItemId,
  onTargetChange,
  onNotify,
  canEdit = true,
}: FindingsPanelProps) {
  const { findings, departments, deleteFinding } = useFindings();
  const { scopeOptions } = useAudits();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "observation" | "nc">("all");
  const [editing, setEditing] = useState<AuditFinding | null>(null);
  const [deleting, setDeleting] = useState<AuditFinding | null>(null);

  const auditFindings = findings.filter(
    (finding) => finding.compliance_evaluation_id === audit.id,
  );
  const counts = findingCounts(auditFindings);
  const normalizedQuery = query.trim().toLowerCase();

  const visible = auditFindings.filter((finding) => {
    if (filter === "nc" && !finding.isnc) return false;
    if (filter === "observation" && finding.isnc) return false;
    const item = audit.items.find(
      (control) => control.id === finding.compliance_evaluation_requirement_id,
    );
    return `${finding.name} ${finding.description} ${item?.title ?? ""} ${item?.lawTitle ?? ""}`
      .toLowerCase()
      .includes(normalizedQuery);
  });

  const closeDialog = () => {
    setEditing(null);
    onTargetChange(null);
  };

  return (
    <section
      id="observations"
      className="space-y-4 border-t border-border pt-6"
      aria-labelledby="observations-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <h2 id="observations-title" className="text-xl font-semibold text-foreground">
            {t("Observations")}
          </h2>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 ce-text-partial">
              <MessageSquare className="h-4 w-4" />
              {counts.observations} {t("observations")}
            </span>
            <span className="inline-flex items-center gap-1.5 ce-text-deviation">
              <AlertTriangle className="h-4 w-4" />
              {counts.nonconformities} {t("nonconformities")}
            </span>
          </div>
        </div>
        {canEdit && (
          <Button type="button" size="sm" onClick={() => onTargetChange("")}>
            <Plus className="h-4 w-4" />
            {t("New observation")}
          </Button>
        )}
      </div>

      {auditFindings.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="h-9 pl-9"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search observations...")}
              aria-label={t("Search observations")}
            />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label={t("Observation type")}>
            {(
              [
                { id: "all", label: t("All"), count: auditFindings.length },
                { id: "observation", label: t("Observations"), count: counts.observations },
                { id: "nc", label: t("Nonconformities"), count: counts.nonconformities },
              ] as const
            ).map((option) => (
              <Button
                key={option.id}
                type="button"
                size="sm"
                variant={filter === option.id ? "secondary" : "ghost"}
                aria-pressed={filter === option.id}
                onClick={() => setFilter(option.id)}
              >
                {option.label} <span className="ce-num">{option.count}</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground">
          <MessageSquare className="mx-auto mb-2 h-6 w-6" />
          {auditFindings.length === 0
            ? t("No observations recorded.")
            : t("No observations match your filters.")}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((finding) => {
            const item = audit.items.find(
              (control) => control.id === finding.compliance_evaluation_requirement_id,
            );
            return (
              <article
                key={finding.id}
                className="min-w-0 rounded-lg border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-2">
                    <Badge variant={finding.isnc ? "deviation" : "partial"} className="gap-1">
                      {finding.isnc ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <MessageSquare className="h-3 w-3" />
                      )}
                      {finding.isnc ? t("Nonconformity") : t("Observation")}
                    </Badge>
                    <h3 className="break-words text-sm font-semibold text-foreground">
                      {finding.name}
                    </h3>
                  </div>
                  {canEdit && <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title={t("Edit observation")}
                      aria-label={t("Edit :name").replace(":name", finding.name)}
                      onClick={() => setEditing(finding)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title={t("Delete observation")}
                      aria-label={t("Remove :name").replace(":name", finding.name)}
                      onClick={() => setDeleting(finding)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>}
                </div>
                <ExpandableDescription text={finding.description} className="text-sm text-foreground" />
                {finding.scope_ref_id && (
                  <p className="text-xs text-muted-foreground">
                    {t("Object")}: {scopeOptions.find((option) => option.id === finding.scope_ref_id)?.name ?? finding.scope_ref_id}
                  </p>
                )}
                <p className="mt-3 break-words text-xs text-muted-foreground">
                  {item?.lawTitle} · {item?.requirementRef ?? item?.lawCode} · {item?.title}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {canEdit && (targetItemId !== null || editing) && (
        <FindingDialog
          audit={audit}
          initialItemId={targetItemId ?? ""}
          existing={editing}
          onClose={closeDialog}
          onNotify={onNotify}
        />
      )}

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete observation?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("Observation ”:name” will be deleted and the result recalculated. The assessment is not affected.")
                .replace(":name", deleting?.name ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) {
                  void deleteFinding(deleting.id).then(() => {
                    onNotify?.(t("The observation has been deleted."), "success");
                  }).catch((cause) => {
                    onNotify?.(
                      cause instanceof Error ? cause.message : t("The observation could not be deleted."),
                      "error",
                    );
                  });
                }
                setDeleting(null);
              }}
            >
              {t("Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function FindingDialog({
  audit,
  initialItemId,
  existing,
  onClose,
  onNotify,
}: {
  audit: Audit;
  initialItemId: string;
  existing: AuditFinding | null;
  onClose: () => void;
  onNotify?: ((message: string, tone?: "success" | "info" | "error") => void) | undefined;
}) {
  const { departments, saveFinding } = useFindings();
  const { scopeOptions } = useAudits();
  const selectedScopeOptions = getScopeOptionsForAudit(audit.scope, scopeOptions);
  const [draft, setDraft] = useState<FindingDraft>(
    existing ?? {
      compliance_evaluation_requirement_id: initialItemId,
      department_id: "",
      name: "",
      description: "",
      isnc: false,
      scope_ref_id: "",
    },
  );
  const [error, setError] = useState("");
  const selectedItem = audit.items.find(
    (item) => item.id === draft.compliance_evaluation_requirement_id,
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await saveFinding(audit, draft, existing?.id);
      onNotify?.(
        existing
          ? t("The observation has been updated.")
          : draft.isnc
            ? t("The nonconformity has been recorded.")
            : t("The observation has been recorded."),
        "success",
      );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("The observation could not be recorded."));
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{existing ? t("Edit observation") : t("New observation")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="finding-department" className="text-sm font-medium text-foreground">
              {t("Department")}
            </label>
            <select
              id="finding-department"
              required
              value={draft.department_id}
              onChange={(event) => setDraft({ ...draft, department_id: event.target.value })}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="">{t("Select department")}</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="finding-control" className="text-sm font-medium text-foreground">
              {audit.level === "law" ? t("Requirement source / checkpoint") : t("Requirement / checkpoint")}
            </label>
            <select
              id="finding-control"
              required
              value={draft.compliance_evaluation_requirement_id}
              onChange={(event) =>
                setDraft({ ...draft, compliance_evaluation_requirement_id: event.target.value })
              }
              className="h-10 w-full min-w-0 truncate rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">{t("Select checkpoint")}</option>
              {audit.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.lawTitle} · {item.requirementRef ?? item.lawCode} · {item.title}
                </option>
              ))}
            </select>
            {selectedItem && (
              <p className="break-words text-xs text-muted-foreground">{selectedItem.title}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="finding-scope" className="text-sm font-medium text-foreground">
              {t("Associated object (optional)")}
            </label>
            <select
              id="finding-scope"
              value={draft.scope_ref_id ?? ""}
              onChange={(event) => setDraft({ ...draft, scope_ref_id: event.target.value })}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="">{t("No specific object")}</option>
              {selectedScopeOptions.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="finding-name" className="text-sm font-medium text-foreground">
              {t("Title")}
            </label>
            <Input
              id="finding-name"
              required
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              placeholder={t("Brief description of the observation")}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="finding-description" className="text-sm font-medium text-foreground">
              {t("Description")}
            </label>
            <Textarea
              id="finding-description"
              required
              rows={4}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              placeholder={t("Describe what was observed and any evidence...")}
            />
          </div>
          <div className="flex items-center justify-between gap-3 border-y border-border py-3">
            <label
              htmlFor="finding-isnc"
              className="flex items-center gap-2 text-sm font-medium text-foreground"
            >
              <AlertTriangle className="h-4 w-4 ce-text-deviation" />
              {t("Nonconformity")}
            </label>
            <Switch
              id="finding-isnc"
              checked={draft.isnc}
              onCheckedChange={(isnc) => setDraft({ ...draft, isnc })}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm ce-text-deviation">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("Cancel")}
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              {existing ? t("Save changes") : t("Record observation")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
