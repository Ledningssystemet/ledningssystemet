import React, { useState } from "react";
import { Building2, ChevronDown, MapPin, Scale, Search, Wrench } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Input } from "./ui/input";
import {
  LAWS,
  SCOPE_OPTIONS,
  type Audit,
  type LawDefinition,
  type ScopeCategory,
  type ScopeOption,
} from "../lib/audit-data";
import { getScopeOptionsForAudit } from "../lib/audit-logic";
import { getAuditLawSummaries, SCOPE_CATEGORY_LABELS } from "../lib/audit-program";
import { t } from "../../../lib/i18n";

interface CompactMetaSummaryProps {
  audit: Audit;
  laws?: readonly LawDefinition[];
  scopeOptions?: readonly ScopeOption[];
  onSelectLaw?: (lawId: string) => void;
}

const CATEGORY_ORDER = Object.keys(SCOPE_CATEGORY_LABELS) as ScopeCategory[];

function formatScopeCategoryCount(category: ScopeCategory, count: number): string {
  if (category === "location") return `${count} ${count === 1 ? t("location") : t("locations")}`;
  if (category === "asset") return `${count} ${count === 1 ? t("asset") : t("assets")}`;
  if (category === "process") return `${count} ${count === 1 ? t("process") : t("processes")}`;
  return `${count} ${SCOPE_CATEGORY_LABELS[category].toLowerCase()}`;
}

function CategoryIcon({ category }: { category: ScopeCategory }) {
  if (category === "location") return <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />;
  if (category === "asset") return <Wrench className="h-3.5 w-3.5 shrink-0 text-primary" />;
  return <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />;
}

export function CompactMetaSummary({
  audit,
  laws: lawCatalog = LAWS,
  scopeOptions: scopeCatalog = SCOPE_OPTIONS,
  onSelectLaw,
}: CompactMetaSummaryProps) {
  const [lawQuery, setLawQuery] = useState("");
  const [scopeQuery, setScopeQuery] = useState("");
  const [lawOpen, setLawOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);

  const laws = getAuditLawSummaries(audit, lawCatalog);
  const scopeOptions = getScopeOptionsForAudit(audit.scope, scopeCatalog);

  const groupedScopes: { category: ScopeCategory; items: ScopeOption[] }[] = CATEGORY_ORDER.map(
    (category) => ({
      category,
      items: scopeOptions.filter((s) => s.category === category),
    }),
  ).filter((g) => g.items.length > 0);

  const filteredLaws = lawQuery.trim()
    ? laws.filter((l) => {
        const q = lawQuery.toLowerCase();
        return (
          l.lawTitle.toLowerCase().includes(q) ||
          l.lawCode.toLowerCase().includes(q) ||
          l.area.toLowerCase().includes(q)
        );
      })
    : laws;

  const filteredScopeGroups = groupedScopes
    .map((g) => ({
      ...g,
      items: scopeQuery.trim()
        ? g.items.filter(
            (s) =>
              s.name.toLowerCase().includes(scopeQuery.toLowerCase()) ||
              s.detail.toLowerCase().includes(scopeQuery.toLowerCase()),
          )
        : g.items,
    }))
    .filter((g) => g.items.length > 0);

  const scopePreviewNames = scopeOptions.slice(0, 2).map((s) => s.name);
  const remainingScopes = Math.max(0, scopeOptions.length - scopePreviewNames.length);

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Popover open={lawOpen} onOpenChange={setLawOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/70 px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent/50 cursor-pointer"
          >
            <Scale className="h-3.5 w-3.5 text-primary" />
            <span className="ce-num">
              {laws.length} {laws.length === 1 ? t("requirement source") : t("requirement sources")}
            </span>
            {audit.level === "requirement" && (
              <span className="text-muted-foreground ce-num">({audit.items.length} {t("requirements")})</span>
            )}
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              {t("Included requirement sources")} ({laws.length})
            </span>
            <span className="text-[11px] text-muted-foreground">
              {audit.level === "law" ? t("Requirement source level") : `${audit.items.length} ${t("requirements")}`}
            </span>
          </div>
          {laws.length > 5 && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={lawQuery}
                onChange={(e) => setLawQuery(e.target.value)}
                placeholder={t("Filter requirement sources...")}
                className="h-7 pl-8 text-xs"
              />
            </div>
          )}
          <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
            {filteredLaws.map((law) => {

              return (
                <button
                  key={law.lawId}
                  type="button"
                  onClick={() => {
                    onSelectLaw?.(law.lawId);
                    if (onSelectLaw) setLawOpen(false);
                  }}
                  className={`flex w-full items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                    onSelectLaw ? "hover:bg-accent/50 cursor-pointer" : "cursor-default"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{law.lawTitle}</p>
                    <p className="text-[11px] text-muted-foreground">
                      <span className="ce-num">{law.lawCode}</span> · {law.area}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground ce-num">
                    {law.failedItems > 0 ? (
                      <span className="font-medium ce-text-deviation">{law.failedItems} {t("nc.")}</span>
                    ) : law.remarkItems > 0 ? (
                      <span className="font-medium ce-text-partial">{law.remarkItems} {t("obs.")}</span>
                    ) : ''}
                  </span>
                </button>
              );
            })}
            {filteredLaws.length === 0 && (
              <p className="py-3 text-center text-xs text-muted-foreground">{t("No requirement sources match.")}</p>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <Popover open={scopeOpen} onOpenChange={setScopeOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-muted/70 px-2.5 py-1 text-foreground transition-colors hover:border-primary/50 hover:bg-accent/50 cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate font-medium">
              {scopeOptions.length <= 2
                ? scopePreviewNames.join(", ")
                : groupedScopes
                    .map((g) => formatScopeCategoryCount(g.category, g.items.length))
                    .join(" · ")}
            </span>
            {scopeOptions.length <= 2 && remainingScopes > 0 && (
              <span className="text-muted-foreground ce-num">+{remainingScopes}</span>
            )}
            <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              {t("Scope")} ({scopeOptions.length} {t("objects")})
            </span>
          </div>
          {scopeOptions.length > 6 && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={scopeQuery}
                onChange={(e) => setScopeQuery(e.target.value)}
                placeholder={t("Filter scope...")}
                className="h-7 pl-8 text-xs"
              />
            </div>
          )}
          <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
            {filteredScopeGroups.map((group) => (
              <div key={group.category} className="space-y-1">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <CategoryIcon category={group.category} />
                  {SCOPE_CATEGORY_LABELS[group.category]} ({group.items.length})
                </p>
                <ul className="space-y-1 pl-5">
                  {group.items.map((item) => (
                    <li key={item.id} className="text-xs">
                      <span className="font-medium text-foreground">{item.name}</span>
                      <span className="ml-1.5 text-[11px] text-muted-foreground">
                        {item.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {filteredScopeGroups.length === 0 && (
              <p className="py-3 text-center text-xs text-muted-foreground">
                {t("No scope matches.")}
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
