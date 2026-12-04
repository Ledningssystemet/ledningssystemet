import { Search } from "lucide-react";
import React, { useMemo, useState } from "react";
import { Checkbox } from "./ui/checkbox";
import { ExpandableDescription } from "./ExpandableDescription";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { LAWS, type LawDefinition } from "../lib/audit-data";
import { getLawAreas } from "../lib/audit-program";
import { t } from "../../../lib/i18n";

interface LawRequirementSelectorProps {
  laws?: readonly LawDefinition[];
  selectedLawIds: string[];
  onChangeLaws: (ids: string[]) => void;
}

export function LawRequirementSelector({
  laws = LAWS,
  selectedLawIds,
  onChangeLaws,
}: LawRequirementSelectorProps) {
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [onlySelected, setOnlySelected] = useState(false);

  const areas = useMemo(() => getLawAreas(laws), [laws]);

  const visibleLaws = useMemo(() => {
    const q = query.trim().toLowerCase();
    return laws.filter((law) => {
      if (areaFilter !== "all" && law.area !== areaFilter) return false;
      if (onlySelected) {
        if (!selectedLawIds.includes(law.id)) return false;
      }
      if (!q) return true;
      const matchesLaw =
        law.title.toLowerCase().includes(q) ||
        law.code.toLowerCase().includes(q) ||
        law.area.toLowerCase().includes(q) ||
        law.summary.toLowerCase().includes(q);
      return matchesLaw;
    });
  }, [laws, query, areaFilter, onlySelected, selectedLawIds]);

  const toggleLaw = (lawId: string) => {
    if (selectedLawIds.includes(lawId)) {
      onChangeLaws(selectedLawIds.filter((id) => id !== lawId));
    } else {
      onChangeLaws([...selectedLawIds, lawId]);
    }
  };

  const toolbar = (
    <div className="space-y-2.5 pb-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search requirement sources...")}
            className="h-9 pl-9 text-sm"
          />
        </div>
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
          <Checkbox checked={onlySelected} onCheckedChange={(v) => setOnlySelected(v === true)} />
          {t("Selected only")}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setAreaFilter("all")}
          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
            areaFilter === "all"
              ? "border-primary bg-accent text-accent-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {t("All areas")} ({laws.length})
        </button>
        {areas.map((area) => {
          const active = areaFilter === area;
          return (
            <button
              key={area}
              type="button"
              onClick={() => setAreaFilter(area)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {area}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div>
      {toolbar}
      <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
        {visibleLaws.map((law) => {
          const checked = selectedLawIds.includes(law.id);
          return (
              <div
                key={law.id}
                className={`rounded-lg border p-3.5 transition-colors ${
                  checked ? "border-primary bg-accent/40" : "border-border bg-card hover:bg-muted/60"
                }`}
              >
                <label htmlFor={`law-option-${law.id}`} className="flex cursor-pointer items-start gap-3">
                  <Checkbox
                    id={`law-option-${law.id}`}
                    checked={checked}
                    onCheckedChange={() => toggleLaw(law.id)}
                    className="mt-0.5"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{law.title}</span>
                      <span className="text-xs text-muted-foreground ce-num">{law.code}</span>
                      <Badge variant="outline" className="text-xs font-normal">
                        {law.area}
                      </Badge>
                    </span>
                  </span>
                </label>
                {law.summary && <ExpandableDescription text={law.summary} className="mt-1 text-xs text-muted-foreground" />}
              </div>
          );
        })}
        {visibleLaws.length === 0 && (
          <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
            {t("No requirement sources match the search.")}
          </p>
        )}
      </div>
    </div>
  );
}
