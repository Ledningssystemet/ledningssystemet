import React, { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { LawRequirementSelector } from "../components/LawRequirementSelector";
import { ScopeSelector } from "../components/ScopeSelector";
import type { AuditLevel, AuditScope } from "../lib/audit-data";
import { getScopeOptionsForAudit, validateNewAudit } from "../lib/audit-logic";
import { useAudits } from "../lib/audit-store";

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
    initialLaw ? [initialLaw.id] : laws.slice(0, 2).map((l) => l.id),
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
      onNotify?.(`Skapade "${created.title}" med ${created.items.length} kontrollpunkter.`, "success");
      onCreated(created.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Utvärderingen kunde inte sparas.");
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
          Återgå till översikt
        </button>
        <h1 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
          Skapa ny utvärdering
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Välj kravkällor och om varje källa ska bedömas separat eller tillsammans med alla sina krav.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <div className="space-y-6">
          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold text-foreground">1. Grunduppgifter</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="audit-title">Namn på utvärdering</Label>
                <Input
                  id="audit-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="T.ex. 2026 Q4 Utvärdering – Kemikalier & Arbetsmiljö"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="audit-auditor">Utvärderare / deltagare</Label>
                <Textarea
                  id="audit-auditor"
                  rows={2}
                  value={auditor}
                  onChange={(e) => setAuditor(e.target.value)}
                  placeholder="T.ex. Karin Lindholm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="audit-date">Startdatum</Label>
                <Input
                  id="audit-date"
                  type="date"
                  value={plannedDate}
                  onChange={(e) => setPlannedDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="audit-desc">Beskrivning (valfri)</Label>
                <Textarea
                  id="audit-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Syfte, fokusområden eller bakgrund till utvärderingen"
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">2. Utvärderingsnivå</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Välj om checklistan ska innehålla en punkt per kravkälla eller alla krav från valda källor.
              </p>
            </div>
            <div className="pt-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {level === "law" ? "Välj kravkällor att utvärdera" : "Välj kravkällor vars alla krav ska utvärderas"}
                </span>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={selectAllItems}>
                    Välj alla
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={clearAllItems}>
                    Rensa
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
                  Ta med alla krav från valda kravkällor
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Avmarkera för att bedöma varje kravkälla som en enda kontrollpunkt.
                  </span>
                </span>
              </label>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                3. Utvärderingens omfattning
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Välj vilka objekt som ingår i denna utvärdering. Omfattningen är valbar.
              </p>
            </div>
            <ScopeSelector scopeOptions={scopeOptions} scope={scope} onChange={setScope} />
          </section>
        </div>

        <aside className="space-y-4 rounded-lg border border-border bg-card p-5 lg:sticky lg:top-20">
          <h2 className="text-sm font-semibold text-foreground">Sammanfattning</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Nivå</dt>
              <dd className="font-medium text-foreground">
                {includeRequirements ? "Alla krav" : "En punkt per kravkälla"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Kontrollpunkter</dt>
              <dd className="font-semibold text-primary ce-num">
                {checkpointCount} {checkpointCount === 1 ? "källa" : "källor"}
              </dd>
            </div>
            <p className="text-xs text-muted-foreground">
              Kontrollpunkterna skapas när checklistan genereras.
            </p>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Platser</dt>
              <dd className="ce-num">{scope.locations.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Tillgångar</dt>
              <dd className="ce-num">{scope.assets.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Processer</dt>
              <dd className="ce-num">{scope.processes.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Övriga objekt</dt>
              <dd className="ce-num">{scope.others?.length ?? 0}</dd>
            </div>
          </dl>

          {selectedScopeOptions.length > 0 && (
            <div className="space-y-1.5 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground">
                Vald omfattning ({selectedScopeOptions.length})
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
                      aria-label={`Ta bort ${opt.name}`}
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
            {saving ? "Sparar..." : "Skapa utvärdering och öppna checklista"}
          </Button>
        </aside>
      </form>
    </div>
  );
}
