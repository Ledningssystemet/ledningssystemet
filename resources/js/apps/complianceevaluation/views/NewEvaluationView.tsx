import React, { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { LawRequirementSelector } from "../components/LawRequirementSelector";
import { ScopeSelector } from "../components/ScopeSelector";
import type { AuditLevel, AuditScope } from "../lib/audit-data";
import { getApiErrorMessage } from "../lib/api";
import { getScopeOptionsForAudit, validateNewAudit } from "../lib/audit-logic";
import { useAudits } from "../lib/audit-store";
import { t } from "../../../lib/i18n";

export interface NewEvaluationPreset {
  scopeId?: string;
  lawId?: string;
}

export interface NewEvaluationViewProps {
  preset?: NewEvaluationPreset;
  defaultAuditor?: string;
  onBack: () => void;
  onCreated: (auditId: string) => void;
  onNotify?: (message: string, tone?: "success" | "info" | "error") => void;
}

export function NewEvaluationView({
  preset,
  defaultAuditor = "",
  onBack,
  onCreated,
  onNotify,
}: NewEvaluationViewProps) {
  const { laws, scopeOptions, createAudit } = useAudits();

  const initialLaw = preset?.lawId ? laws.find((l) => l.id === preset.lawId) : undefined;
  const initialScopeOption = preset?.scopeId
    ? scopeOptions.find((s) => s.id === preset.scopeId)
    : undefined;

  const [title, setTitle] = useState("");
  const [auditor, setAuditor] = useState(defaultAuditor);
  const [plannedDate, setPlannedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<AuditLevel>(initialLaw ? "law" : "requirement");
  const [selectedLawIds, setSelectedLawIds] = useState<string[]>(() =>
    initialLaw ? [initialLaw.id] : [],
  );
  const [scope, setScope] = useState<AuditScope>(() => {
    if (initialScopeOption) {
      return {
        locations: initialScopeOption.category === "location" ? [initialScopeOption.id] : [],
        assets: initialScopeOption.category === "asset" ? [initialScopeOption.id] : [],
        processes: initialScopeOption.category === "process" ? [initialScopeOption.id] : [],
        others: !["location", "asset", "process"].includes(initialScopeOption.category) ? [initialScopeOption.id] : [],
      };
    }
    return { locations: [], assets: [], processes: [], others: [] };
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const checkpointCount = selectedLawIds.length;
  const includeRequirements = level === "requirement";
  const selectedScopeOptions = getScopeOptionsForAudit(scope, scopeOptions);

  const removeScopeOption = (id: string) => {
    setScope((prev) => ({
      locations: prev.locations.filter((x) => x !== id),
      assets: prev.assets.filter((x) => x !== id),
      processes: prev.processes.filter((x) => x !== id),
      others: (prev.others ?? []).filter((x) => x !== id),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationError = validateNewAudit({
      title,
      auditor,
      plannedDate,
      level,
      selectedLawIds,
      scope,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await createAudit({
        title,
        description,
        auditor,
        plannedDate,
        level,
        selectedLawIds,
        scope,
      });
      onNotify?.(t('Created ":title" with :count checkpoints.')
        .replace(":count", String(created.items.length)).replace(":title", created.title), "success");
      onCreated(created.id);
    } catch (cause) {
      setError(cause instanceof Error ? getApiErrorMessage(cause) : t("The evaluation could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const selectAllItems = () => setSelectedLawIds(laws.map((law) => law.id));
  const clearAllItems = () => setSelectedLawIds([]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("Return to overview")}
        </button>
        <h1 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
          {t("Create new evaluation")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Select requirement sources and whether to assess each source separately or together with all its requirements.")}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <div className="space-y-6">
          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold text-foreground">{t("1. Basic details")}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="audit-title">{t("Evaluation name")}</Label>
                <Input
                  id="audit-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("E.g. 2026 Q4 Evaluation – Chemicals & Work Environment")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="audit-auditor">{t("Evaluator / participants")}</Label>
                <Textarea
                  id="audit-auditor"
                  rows={2}
                  value={auditor}
                  onChange={(e) => setAuditor(e.target.value)}
                  placeholder={t("E.g. Karin Lindholm")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="audit-date">{t("Start date")}</Label>
                <Input
                  id="audit-date"
                  type="date"
                  value={plannedDate}
                  onChange={(e) => setPlannedDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="audit-desc">{t("Description (optional)")}</Label>
                <Textarea
                  id="audit-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("Purpose, areas of focus or background to the evaluation")}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">{t("2. Evaluation level")}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("Choose whether the checklist should contain one checkpoint per requirement source or all requirements from selected sources.")}
              </p>
            </div>
            <div className="pt-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {level === "law" ? t("Select requirement sources to evaluate") : t("Select requirement sources whose requirements should all be evaluated")}
                </span>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={selectAllItems}>
                    {t("Select all")}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={clearAllItems}>
                    {t("Clear")}
                  </Button>
                </div>
              </div>
              <LawRequirementSelector
                laws={laws}
                selectedLawIds={selectedLawIds}
                onChangeLaws={setSelectedLawIds}
              />
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                <input
                  type="checkbox"
                  checked={level === "requirement"}
                  onChange={(event) => setLevel(event.target.checked ? "requirement" : "law")}
                  className="mt-0.5"
                />
                <span>
                  {t("Include all requirements from selected requirement sources")}
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {t("Uncheck to assess each requirement source as a single checkpoint.")}
                  </span>
                </span>
              </label>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {t("3. Evaluation scope")}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("Select the objects included in this evaluation. The scope is optional.")}
              </p>
            </div>
            <ScopeSelector scopeOptions={scopeOptions} scope={scope} onChange={setScope} />
          </section>
        </div>

        <aside className="space-y-4 rounded-lg border border-border bg-card p-5 lg:sticky lg:top-20">
          <h2 className="text-sm font-semibold text-foreground">{t("Summary")}</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("Level")}</dt>
              <dd className="font-medium text-foreground">
                {includeRequirements ? t("All requirements") : t("One checkpoint per requirement source")}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("Checkpoints")}</dt>
              <dd className="font-semibold text-primary ce-num">
                {checkpointCount} {checkpointCount === 1 ? t("source") : t("sources")}
              </dd>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("Checkpoints are created when the checklist is generated.")}
            </p>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("Locations")}</dt>
              <dd className="ce-num">{scope.locations.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("Assets")}</dt>
              <dd className="ce-num">{scope.assets.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("Processes")}</dt>
              <dd className="ce-num">{scope.processes.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("Other objects")}</dt>
              <dd className="ce-num">{scope.others?.length ?? 0}</dd>
            </div>
          </dl>

          {selectedScopeOptions.length > 0 && (
            <div className="space-y-1.5 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground">
                {t("Selected scope")} ({selectedScopeOptions.length})
              </p>
              <div className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">
                {selectedScopeOptions.map((opt) => (
                  <span
                    key={opt.id}
                    className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] text-foreground"
                  >
                    <span className="max-w-[180px] truncate">{opt.name}</span>
                    <button
                      type="button"
                      onClick={() => removeScopeOption(opt.id)}
                      aria-label={t("Remove :name").replace(":name", opt.name)}
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-md border px-3 py-2 text-xs ce-tone-deviation">
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={saving || checkpointCount === 0}
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving ? t("Saving...") : t("Create evaluation")}
          </Button>
        </aside>
      </form>
    </div>
  );
}
