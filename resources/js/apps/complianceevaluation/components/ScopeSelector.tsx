import React, { useMemo, useState } from "react";
import { Building2, MapPin, Search, Wrench } from "lucide-react";
import { Checkbox } from "./ui/checkbox";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { t } from "../../../lib/i18n";
import {
  SCOPE_OPTIONS,
  type AuditScope,
  type ScopeCategory,
  type ScopeOption,
} from "../lib/audit-data";

interface ScopeSelectorProps {
  scopeOptions?: readonly ScopeOption[];
  scope: AuditScope;
  onChange: (next: AuditScope) => void;
  limitListHeight?: boolean;
}

const GROUPS: {
  category: ScopeCategory;
  field: keyof AuditScope;
  title: string;
  icon: typeof MapPin;
}[] = [
  { category: "location", field: "locations", title: "Locations", icon: MapPin },
  { category: "asset", field: "assets", title: "Assets", icon: Wrench },
  { category: "process", field: "processes", title: "Processes", icon: Building2 },
  { category: "department", field: "others", title: "Departments", icon: Building2 },
  { category: "informationType", field: "others", title: "Information types", icon: Building2 },
  { category: "supplier", field: "others", title: "Suppliers", icon: Building2 },
  { category: "processActivity", field: "others", title: "Process activities", icon: Building2 },
  { category: "customer", field: "others", title: "Customers", icon: Building2 },
];

const FIELD_BY_CATEGORY: Record<ScopeCategory, keyof AuditScope> = {
  location: "locations",
  asset: "assets",
  process: "processes",
  department: "others",
  informationType: "others",
  supplier: "others",
  processActivity: "others",
  customer: "others",
};

export function ScopeSelector({
  scopeOptions = SCOPE_OPTIONS,
  scope,
  onChange,
  limitListHeight = true,
}: ScopeSelectorProps) {
  const [activeCategory, setActiveCategory] = useState<"all" | ScopeCategory>("all");
  const [query, setQuery] = useState("");

  const toggle = (field: keyof AuditScope, id: string) => {
    const current = scope[field] ?? [];
    const nextList = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    onChange({ ...scope, [field]: nextList });
  };

  const visibleOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopeOptions.filter((opt) => {
      if (activeCategory !== "all" && opt.category !== activeCategory) return false;
      if (!q) return true;
      return opt.name.toLowerCase().includes(q) || opt.detail.toLowerCase().includes(q);
    });
  }, [scopeOptions, activeCategory, query]);

  const selectVisible = () => {
    const next = {
      locations: [...scope.locations],
      assets: [...scope.assets],
      processes: [...scope.processes],
      others: [...(scope.others ?? [])],
    };
    for (const opt of visibleOptions) {
      const field = FIELD_BY_CATEGORY[opt.category];
      if (!next[field].includes(opt.id)) next[field].push(opt.id);
    }
    onChange(next);
  };

  const clearVisible = () => {
    const visibleSet = new Set(visibleOptions.map((o) => o.id));
    onChange({
      locations: scope.locations.filter((id) => !visibleSet.has(id)),
      assets: scope.assets.filter((id) => !visibleSet.has(id)),
      processes: scope.processes.filter((id) => !visibleSet.has(id)),
      others: (scope.others ?? []).filter((id) => !visibleSet.has(id)),
    });
  };

  const totalSelected = scope.locations.length + scope.assets.length + scope.processes.length + (scope.others?.length ?? 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search objects...")}
            className="h-9 pl-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={selectVisible}>
            {t("Select visible")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={clearVisible}>
            {t("Clear visible")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
            activeCategory === "all"
              ? "border-primary bg-accent text-accent-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {t("All")}
          <span className="ce-num">
            {totalSelected}/{scopeOptions.length}
          </span>
        </button>
        {GROUPS.map((group) => {
          const Icon = group.icon;
          const count = (scope[group.field] ?? []).filter((id) => scopeOptions.some((option) => option.id === id && option.category === group.category)).length;
          const total = scopeOptions.filter((o) => o.category === group.category).length;
          const active = activeCategory === group.category;
          return (
            <button
              key={group.category}
              type="button"
              onClick={() => setActiveCategory(group.category)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-primary" />
              {t(group.title)}
              <span className="ce-num">
                {count}/{total}
              </span>
            </button>
          );
        })}
      </div>

      <div className={`grid ${limitListHeight ? "max-h-[340px]" : ""} gap-2 overflow-y-auto pr-1 sm:grid-cols-2`}>
        {visibleOptions.map((opt) => {
          const field = FIELD_BY_CATEGORY[opt.category];
          const checked = (scope[field] ?? []).includes(opt.id);
          const Icon =
            opt.category === "location" ? MapPin : opt.category === "asset" ? Wrench : Building2;
          return (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 transition-colors ${
                checked ? "border-primary bg-accent/40" : "border-border bg-card hover:bg-muted/60"
              }`}
            >
              <Checkbox
                checked={checked}
                onCheckedChange={() => toggle(field, opt.id)}
                className="mt-0.5"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-medium leading-snug text-foreground">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">{opt.name}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">{opt.detail}</span>
              </span>
            </label>
          );
        })}
        {visibleOptions.length === 0 && (
          <p className="col-span-full rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
            {t("No scope objects match the search.")}
          </p>
        )}
      </div>
    </div>
  );
}
