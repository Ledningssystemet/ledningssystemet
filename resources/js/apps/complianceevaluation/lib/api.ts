import axios from "axios";
import type { Audit, LawDefinition, ScopeOption } from "./audit-data";
import type { AuditFinding } from "./findings";
import { t } from "../../../lib/i18n";

type ApiRecord = Record<string, unknown>;

const LIST_FIELDS = {
  ComplianceEvaluation: "id,name,description,participants,startdate,created_at,finished,archived,summary,requirement_sources,scopes,statistics",
  RequirementSource: "id,name,reference,description",
  Requirement: "id,requirement_source_id,name,reference,description,applicable,governance,controls",
  ComplianceEvaluationRequirement: "id,compliance_evaluation_id,requirement_id,cers_id,name,reference,description,governance,note,evaluated,applicable,requirement_applicable,controls,requirement_source_id",
  ComplianceEvaluationScope: "id,compliance_evaluation_id,scopeable_type,scopeable_id",
  ComplianceEvaluationFinding: "id,compliance_evaluation_requirement_id,compliance_evaluation_requirement_source_id,compliance_evaluation_scope_id,department_id,name,description,isnc,created_at",
  Site: "id,name,description",
  Asset: "id,name,description",
  Process: "id,name,description",
  Department: "id,name",
  InformationType: "id,name",
  Supplier: "id,name",
  ProcessActivity: "id,name",
  Customer: "id,name",
} satisfies Record<string, string>;

const CACHEABLE_CONTEXT_MODELS = new Set<keyof typeof LIST_FIELDS>([
  "RequirementSource",
  "Requirement",
  "Site",
  "Asset",
  "Process",
  "Department",
  "InformationType",
  "Supplier",
  "ProcessActivity",
  "Customer",
]);
const REFERENCE_MODELS = new Set<keyof typeof LIST_FIELDS>([
  "Site", "Asset", "Process", "Department", "InformationType", "Supplier", "ProcessActivity", "Customer",
]);
const contextListCache = new Map<string, Promise<ApiRecord[]>>();

export interface ComplianceEvaluationData {
  audits: Audit[];
  findings: AuditFinding[];
  laws: LawDefinition[];
  scopeOptions: ScopeOption[];
  departments: { id: string; name: string }[];
}

function records(response: unknown): ApiRecord[] {
  const body = response as { data?: unknown };
  const result = Array.isArray(body) ? body : body?.data;
  if (!Array.isArray(result)) {
    throw new Error(t("The API response did not contain a list of records."));
  }
  return result as ApiRecord[];
}

function id(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(t("The API response does not contain a valid ID."));
  }
  return String(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function bool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1") return true;
  if (value === 0 || value === "0") return false;
  return fallback;
}

function optionalBool(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1") return true;
  if (value === 0 || value === "0") return false;
  return undefined;
}

function controlNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((control) => {
    if (typeof control !== "object" || control === null || !("name" in control)) return [];
    if ("not_applicable_at" in control && control.not_applicable_at !== null && control.not_applicable_at !== undefined) return [];
    const name = text(control.name).trim();
    return name ? [name] : [];
  });
}

function lawsFromCatalog(sources: ApiRecord[], requirements: ApiRecord[]): LawDefinition[] {
  const requirementsBySource = new Map<string, ApiRecord[]>();
  for (const requirement of requirements) {
    const sourceId = id(requirement.requirement_source_id);
    const grouped = requirementsBySource.get(sourceId) ?? [];
    grouped.push(requirement);
    requirementsBySource.set(sourceId, grouped);
  }

  return sources.map((source) => ({
    id: id(source.id),
    code: text(source.reference),
    title: text(source.name),
    area: t("Requirement source"),
    summary: text(source.description),
    requirements: (requirementsBySource.get(id(source.id)) ?? []).map((requirement) => ({
      id: id(requirement.id),
      ref: text(requirement.reference),
      title: text(requirement.name),
      guidance: text(requirement.description),
      applicable: optionalBool(requirement.applicable),
      governance: text(requirement.governance),
      controls: controlNames(requirement.controls),
    })),
  }));
}

async function fetchList(
  model: keyof typeof LIST_FIELDS,
  params: Record<string, unknown> = {},
  signal?: AbortSignal,
  fields: string = LIST_FIELDS[model],
): Promise<ApiRecord[]> {
  if (REFERENCE_MODELS.has(model) && fields === LIST_FIELDS[model]
      && Object.keys(params).every(key => key === "sort" && params[key] === "name")) {
    const response = await axios.get(`/api/v1/list/${model}`, {
      headers: { Accept: "application/json" },
      signal,
    });
    if (!Array.isArray(response.data)) {
      throw new Error(t("The API response did not contain a list of records."));
    }
    return response.data as ApiRecord[];
  }

  const result: ApiRecord[] = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await axios.get(`/api/v1/crud/${model}`, {
      params: { per_page: 500, page, ...params, "fields[_]": fields },
      headers: { Accept: "application/json" },
      signal,
    });
    const body = response.data as { data?: unknown; last_page?: unknown };
    result.push(...records(body));
    lastPage = typeof body.last_page === "number" ? body.last_page : 1;
    page++;
  } while (page <= lastPage);
  return result;
}

function abortable<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException("The operation was aborted.", "AbortError"));

  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(new DOMException("The operation was aborted.", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", abort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      },
    );
  });
}

async function list(
  model: keyof typeof LIST_FIELDS,
  params: Record<string, unknown> = {},
  signal?: AbortSignal,
  fields: string = LIST_FIELDS[model],
): Promise<ApiRecord[]> {
  if (!CACHEABLE_CONTEXT_MODELS.has(model)) {
    return fetchList(model, params, signal, fields);
  }

  const key = JSON.stringify([model, params, fields]);
  let request = contextListCache.get(key);
  if (!request) {
    request = fetchList(model, params, undefined, fields);
    contextListCache.set(key, request);
    void request.catch(() => {
      if (contextListCache.get(key) === request) contextListCache.delete(key);
    });
  }
  return abortable(request, signal);
}

async function listOptionalModel(
  model: keyof typeof LIST_FIELDS,
  signal?: AbortSignal,
): Promise<ApiRecord[]> {
  try {
    return await list(model, { sort: "name" }, signal);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 403) return [];
    throw error;
  }
}

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.length > 0) return message;
    if (error.response?.status === 401) return t("Your session has expired. Please sign in again.");
    if (error.response?.status === 403) return t("You do not have permission to perform this action.");
  }
  return error instanceof Error ? error.message : t("The action could not be completed.");
}

function status(evaluated: boolean, applicable: boolean): Audit["items"][number]["status"] {
  if (!applicable) return "not_applicable";
  return evaluated ? "approved" : "unanswered";
}

function scopeCategory(type: unknown): ScopeOption["category"] | null {
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\Site") return "location";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\Asset") return "asset";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\Process") return "process";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\Department") return "department";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\InformationType") return "informationType";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\Supplier") return "supplier";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\ProcessActivity") return "processActivity";
  if (type === "Ledningssystemet\\Ledningssystemet\\Models\\Customer") return "customer";
  return null;
}

function addScope(audit: Audit, scope: ApiRecord): void {
  const category = scopeCategory(scope.scopeable_type);
  if (!category) return;
  const key = category === "location" ? "locations" : category === "asset" ? "assets" : category === "process" ? "processes" : "others";
  const ref = `${category}:${id(scope.scopeable_id)}`;
  if (key === "others") {
    audit.scope.others ??= [];
    audit.scope.others.push(ref);
  } else {
    audit.scope[key].push(ref);
  }
  audit.scopeLinkIds ??= {};
  audit.scopeLinkIds[ref] = id(scope.id);
}

function evaluationScopes(evaluation: ApiRecord): ApiRecord[] {
  if (!Array.isArray(evaluation.scopes)) {
    throw new Error(t("The API response did not contain a list of records."));
  }
  return evaluation.scopes as ApiRecord[];
}

export async function loadComplianceEvaluations(signal?: AbortSignal): Promise<ComplianceEvaluationData> {
  const [evaluations, sources, requirements, evaluationRequirements, findings, sites, assets, processes, departments, informationTypes, suppliers, processActivities, customers] =
    await Promise.all([
      list("ComplianceEvaluation", {}, signal),
      list("RequirementSource", {}, signal),
      list("Requirement", {}, signal),
      list("ComplianceEvaluationRequirement", {}, signal),
      list("ComplianceEvaluationFinding", {}, signal),
      list("Site", { sort: "name" }, signal),
      listOptionalModel("Asset", signal),
      listOptionalModel("Process", signal),
      list("Department", { sort: "name" }, signal),
      listOptionalModel("InformationType", signal),
      listOptionalModel("Supplier", signal),
      listOptionalModel("ProcessActivity", signal),
      listOptionalModel("Customer", signal),
    ]);

  const laws = lawsFromCatalog(sources, requirements);

  const scopeOptions: ScopeOption[] = [];
  for (const [category, rows] of [
    ["location", sites],
    ["asset", assets],
    ["process", processes],
    ["department", departments],
    ["informationType", informationTypes],
    ["supplier", suppliers],
    ["processActivity", processActivities],
    ["customer", customers],
  ] as const) {
    for (const row of rows) {
      scopeOptions.push({
        id: `${category}:${id(row.id)}`,
        category,
        name: text(row.name),
        detail: text(row.description),
      });
    }
  }

  const itemsByEvaluation = new Map<string, Audit["items"]>();
  const evaluationIdByRequirement = new Map<string, string>();
  const evaluationIdBySourceJoin = new Map<string, string>();
  const pivotById = new Map<string, ApiRecord>();
  for (const evaluation of evaluations) {
    for (const source of (evaluation.requirement_sources as ApiRecord[] | undefined) ?? []) {
      if (source.evaluation_source_id !== undefined) {
        const pivotId = id(source.evaluation_source_id);
        pivotById.set(pivotId, source);
        evaluationIdBySourceJoin.set(pivotId, id(evaluation.id));
      }
    }
  }

  for (const row of evaluationRequirements) {
    const evaluationId = id(row.compliance_evaluation_id);
    const source = pivotById.get(id(row.cers_id));
    const sourceId = source ? id(source.id) : id(row.requirement_source_id);
    const grouped = itemsByEvaluation.get(evaluationId) ?? [];
    const evaluated = bool(row.evaluated, false);
    const applicable = bool(row.applicable, true);
    grouped.push({
      id: id(row.id),
      lawId: sourceId,
      evaluationSourceId: source ? id(source.evaluation_source_id) : undefined,
      lawCode: text(source?.reference),
      lawTitle: text(source?.name),
      requirementId: id(row.requirement_id),
      requirementRef: text(row.reference),
      requirementApplicable: optionalBool(row.requirement_applicable),
      governance: text(row.governance),
      controls: controlNames(row.controls),
      title: text(row.name),
      guidance: text(row.description),
      status: status(evaluated, applicable),
      evaluated,
      applicable,
      notes: text(row.note),
    });
    itemsByEvaluation.set(evaluationId, grouped);
    evaluationIdByRequirement.set(id(row.id), evaluationId);
  }

  const sourceLevelItemsByEvaluation = new Map<string, Audit["items"]>();
  for (const evaluation of evaluations) {
    const evaluationId = id(evaluation.id);
    const linkedSources = (evaluation.requirement_sources as ApiRecord[] | undefined) ?? [];
    for (const source of linkedSources) {
      if (bool(source.include_requirements, true)) continue;
      const sourcePivotId = id(source.evaluation_source_id);
      const evaluated = bool(source.evaluated, false);
      const applicable = bool(source.applicable, true);
      const grouped = sourceLevelItemsByEvaluation.get(evaluationId) ?? [];
      grouped.push({
        id: `source:${sourcePivotId}`,
        evaluationSourceId: sourcePivotId,
        sourceLevel: true,
        lawId: id(source.id),
        lawCode: text(source.reference),
        lawTitle: text(source.name),
        sourceDescription: laws.find((law) => law.id === id(source.id))?.summary,
        sourceRequirements: laws.find((law) => law.id === id(source.id))?.requirements,
        title: text(source.name),
        guidance: text(source.description),
        status: status(evaluated, applicable),
        evaluated,
        applicable,
        notes: text(source.note),
      });
      sourceLevelItemsByEvaluation.set(evaluationId, grouped);
    }
  }

  const auditById = new Map<string, Audit>();
  const audits: Audit[] = evaluations.map((evaluation) => {
    const evaluationId = id(evaluation.id);
    const sourceLinks = (evaluation.requirement_sources as ApiRecord[] | undefined) ?? [];
    const level = sourceLinks.length > 0 && sourceLinks.every((source) => !bool(source.include_requirements, true))
      ? "law"
      : "requirement";
    const items = level === "law"
      ? sourceLevelItemsByEvaluation.get(evaluationId) ?? []
      : itemsByEvaluation.get(evaluationId) ?? [];
    const scope = evaluationScopes(evaluation);
    const audit: Audit = {
      id: evaluationId,
      title: text(evaluation.name),
      description: text(evaluation.description),
      auditor: text(evaluation.participants),
      plannedDate: text(evaluation.startdate),
      createdAt: text(evaluation.created_at),
      level,
      finished: Boolean(evaluation.finished),
      archived: Boolean(evaluation.archived),
      scope: {
        locations: scope.filter((entry) => scopeCategory(entry.scopeable_type) === "location")
          .map((entry) => `location:${id(entry.scopeable_id)}`),
        assets: scope.filter((entry) => scopeCategory(entry.scopeable_type) === "asset")
          .map((entry) => `asset:${id(entry.scopeable_id)}`),
        processes: scope.filter((entry) => scopeCategory(entry.scopeable_type) === "process")
          .map((entry) => `process:${id(entry.scopeable_id)}`),
        others: scope.flatMap((entry) => {
          const category = scopeCategory(entry.scopeable_type);
          return category && !["location", "asset", "process"].includes(category)
            ? [`${category}:${id(entry.scopeable_id)}`] : [];
        }),
      },
      scopeLinkIds: Object.fromEntries(scope.flatMap((entry) => {
        const category = scopeCategory(entry.scopeable_type);
        return category ? [[`${category}:${id(entry.scopeable_id)}`, id(entry.id)]] : [];
      })),
      summary: text(evaluation.summary),
      lawNotes: Object.fromEntries(sourceLinks.map((source) => [id(source.id), text(source.note)])),
      lawSourceJoinIds: Object.fromEntries(sourceLinks.map((source) => [
        id(source.id),
        id(source.evaluation_source_id),
      ])),
      items,
    };
    auditById.set(evaluationId, audit);
    return audit;
  });

  const initialFindings: AuditFinding[] = findings.flatMap((finding) => {
    const requirementId = finding.compliance_evaluation_requirement_id;
    const sourceJoinId = finding.compliance_evaluation_requirement_source_id;
    const uiItemId = sourceJoinId === null || sourceJoinId === undefined
      ? requirementId === null || requirementId === undefined ? null : id(requirementId)
      : `source:${id(sourceJoinId)}`;
    if (uiItemId === null) return [];
    const evaluationId = sourceJoinId === null || sourceJoinId === undefined
      ? evaluationIdByRequirement.get(uiItemId)
      : evaluationIdBySourceJoin.get(id(sourceJoinId));
    if (!evaluationId || !auditById.has(evaluationId)) return [];
    return [{
      id: id(finding.id),
      compliance_evaluation_id: evaluationId,
      compliance_evaluation_requirement_id: uiItemId,
      department_id: id(finding.department_id),
      name: text(finding.name),
      description: text(finding.description),
      isnc: bool(finding.isnc, false),
      created_at: text(finding.created_at),
      scope_ref_id: Object.entries(auditById.get(evaluationId)?.scopeLinkIds ?? {})
        .find(([, scopeId]) => scopeId === String(finding.compliance_evaluation_scope_id))?.[0],
    }];
  });

  return {
    audits,
    findings: initialFindings,
    laws,
    scopeOptions,
    departments: departments.map((department) => ({
      id: id(department.id),
      name: text(department.name),
    })),
  };
}

function evaluationBase(evaluation: ApiRecord): Audit {
  const statistics = evaluation.statistics as ApiRecord | undefined;
  const sourceLinks = (evaluation.requirement_sources as ApiRecord[] | undefined) ?? [];
  const selectedLawIds = sourceLinks.map((source) => id(source.id));
  const level = sourceLinks.length > 0 && sourceLinks.every((source) => !bool(source.include_requirements, true))
    ? "law"
    : "requirement";

  return {
    id: id(evaluation.id),
    title: text(evaluation.name),
    description: text(evaluation.description),
    auditor: text(evaluation.participants),
    plannedDate: text(evaluation.startdate),
    createdAt: text(evaluation.created_at),
    level,
    finished: Boolean(evaluation.finished),
    archived: Boolean(evaluation.archived),
    statistics: statistics ? {
      requirements: Number(statistics.requirements) || 0,
      pass: Number(statistics.pass) || 0,
      fail: Number(statistics.fail) || 0,
      na: Number(statistics.na) || 0,
      open: Number(statistics.open) || 0,
    } : undefined,
    selectedLawIds,
    scope: { locations: [], assets: [], processes: [] },
    summary: text(evaluation.summary),
    lawNotes: Object.fromEntries(sourceLinks.map((source) => [id(source.id), text(source.note)])),
    lawSourceJoinIds: Object.fromEntries(sourceLinks.map((source) => [
      id(source.id),
      id(source.evaluation_source_id),
    ])),
    items: [],
  };
}

function lawsFromSources(sources: ApiRecord[]): LawDefinition[] {
  return sources.map((source) => ({
    id: id(source.id),
    code: text(source.reference),
    title: text(source.name),
    area: t("Requirement source"),
    summary: text(source.description),
    requirements: [],
  }));
}

export async function loadComplianceEvaluationList(signal?: AbortSignal): Promise<ComplianceEvaluationData> {
  const [evaluations, scopeOptions] = await Promise.all([
    list("ComplianceEvaluation", {}, signal),
    loadComplianceEvaluationScopes(signal),
  ]);
  const audits = evaluations.map(evaluationBase);
  evaluations.forEach((evaluation, index) => {
    for (const scope of evaluationScopes(evaluation)) addScope(audits[index], scope);
  });
  const sourceMap = new Map<string, ApiRecord>();
  for (const evaluation of evaluations) {
    for (const source of (evaluation.requirement_sources as ApiRecord[] | undefined) ?? []) {
      sourceMap.set(id(source.id), source);
    }
  }
  return {
    audits,
    findings: [],
    laws: lawsFromSources(Array.from(sourceMap.values())),
    scopeOptions,
    departments: [],
  };
}

export async function loadComplianceEvaluationScopes(signal?: AbortSignal): Promise<ScopeOption[]> {
  const [sites, assets, processes, departments, informationTypes, suppliers, processActivities, customers] = await Promise.all([
    list("Site", { sort: "name" }, signal),
    listOptionalModel("Asset", signal),
    listOptionalModel("Process", signal),
    listOptionalModel("Department", signal),
    listOptionalModel("InformationType", signal),
    listOptionalModel("Supplier", signal),
    listOptionalModel("ProcessActivity", signal),
    listOptionalModel("Customer", signal),
  ]);
  const scopeOptions: ScopeOption[] = [];
  for (const [category, rows] of [
    ["location", sites],
    ["asset", assets],
    ["process", processes],
    ["department", departments],
    ["informationType", informationTypes],
    ["supplier", suppliers],
    ["processActivity", processActivities],
    ["customer", customers],
  ] as const) {
    for (const row of rows) {
      scopeOptions.push({
        id: `${category}:${id(row.id)}`,
        category,
        name: text(row.name),
        detail: text(row.description),
      });
    }
  }
  return scopeOptions;
}

export async function loadApplicableRequirementSourceIds(signal?: AbortSignal): Promise<string[]> {
  const sources = await list("RequirementSource", {}, signal, "id,not_applicable_at");
  return sources.flatMap((source) => {
    if (!Object.prototype.hasOwnProperty.call(source, "not_applicable_at")) {
      throw new Error(t("The API response is missing the requirement source's applicability status."));
    }
    return source.not_applicable_at === null ? [id(source.id)] : [];
  });
}

export async function loadComplianceEvaluationSourceCatalog(
  signal?: AbortSignal,
  existingScopes?: ScopeOption[],
): Promise<{
  laws: LawDefinition[];
  scopeOptions: ScopeOption[];
}> {
  const [sources, scopeOptions] = await Promise.all([
    list("RequirementSource", {}, signal),
    existingScopes ?? loadComplianceEvaluationScopes(signal),
  ]);
  return { laws: lawsFromSources(sources), scopeOptions };
}

export async function loadComplianceEvaluationCatalog(
  signal?: AbortSignal,
  existingScopes?: ScopeOption[],
  requirementSourceIds?: string[],
): Promise<{
  laws: LawDefinition[];
  scopeOptions: ScopeOption[];
}> {
  const requirementFilter = requirementSourceIds === undefined
    ? {}
    : { "filter[requirement_source_id]": requirementSourceIds.join(",") };
  const [sources, requirements, scopeOptions] = await Promise.all([
    list("RequirementSource", {}, signal),
    requirementSourceIds?.length === 0
      ? Promise.resolve([])
      : list("Requirement", requirementFilter, signal),
    existingScopes ?? loadComplianceEvaluationScopes(signal),
  ]);
  return { laws: lawsFromCatalog(sources, requirements), scopeOptions };
}

export async function loadComplianceEvaluationDetail(
  evaluationId: string,
  signal?: AbortSignal,
): Promise<ComplianceEvaluationData> {
  const evaluationResponse = await axios.get(`/api/v1/crud/ComplianceEvaluation/${evaluationId}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  const evaluation = evaluationResponse.data as ApiRecord;
  const sourceLinks = (evaluation.requirement_sources as ApiRecord[] | undefined) ?? [];
  const requirementSourceIds = Array.from(new Set(sourceLinks.map((source) => id(source.id))));
  const [requirements, departments, catalog] = await Promise.all([
    list("ComplianceEvaluationRequirement", {
      "filter[compliance_evaluation_id]": evaluationId,
    }, signal),
    list("Department", { sort: "name" }, signal),
    loadComplianceEvaluationCatalog(signal, undefined, requirementSourceIds),
  ]);

  const requirementIds = requirements.map((row) => id(row.id));
  const sourceJoinIds = sourceLinks.map((row) => id(row.evaluation_source_id));
  const [requirementFindings, sourceFindings] = await Promise.all([
    requirementIds.length > 0
      ? list("ComplianceEvaluationFinding", {
        "filter[compliance_evaluation_requirement_id]": requirementIds.join(","),
      }, signal)
      : Promise.resolve([]),
    sourceJoinIds.length > 0
      ? list("ComplianceEvaluationFinding", {
        "filter[compliance_evaluation_requirement_source_id]": sourceJoinIds.join(","),
      }, signal)
      : Promise.resolve([]),
  ]);

  const audit = evaluationBase(evaluation);
  for (const scope of evaluationScopes(evaluation)) addScope(audit, scope);
  const sourceByJoinId = new Map(sourceLinks.map((source) => [
    id(source.evaluation_source_id),
    source,
  ]));
  const includeRequirements = sourceLinks.some((source) => bool(source.include_requirements, true));

  const lawById = new Map(catalog.laws.map((law) => [law.id, law]));
  audit.items = includeRequirements
    ? requirements.map((row) => {
      const source = sourceByJoinId.get(id(row.cers_id));
      const sourceId = source ? id(source.id) : id(row.requirement_source_id);
      return {
        id: id(row.id),
        lawId: sourceId,
        evaluationSourceId: source ? id(source.evaluation_source_id) : undefined,
        lawCode: text(source?.reference),
        lawTitle: text(source?.name),
        requirementId: id(row.requirement_id),
        requirementRef: text(row.reference),
        requirementApplicable: optionalBool(row.requirement_applicable),
        governance: text(row.governance),
        controls: controlNames(row.controls),
        title: text(row.name),
        guidance: text(row.description),
        status: status(bool(row.evaluated, false), bool(row.applicable, true)),
        evaluated: bool(row.evaluated, false),
        applicable: bool(row.applicable, true),
        notes: text(row.note),
      };
    })
    : sourceLinks.map((source) => ({
      id: `source:${id(source.evaluation_source_id)}`,
      evaluationSourceId: id(source.evaluation_source_id),
      sourceLevel: true,
      lawId: id(source.id),
      lawCode: text(source.reference),
      lawTitle: text(source.name),
      sourceDescription: lawById.get(id(source.id))?.summary,
      sourceRequirements: lawById.get(id(source.id))?.requirements,
      title: text(source.name),
      guidance: text(source.description),
      status: status(bool(source.evaluated, false), bool(source.applicable, true)),
      evaluated: bool(source.evaluated, false),
      applicable: bool(source.applicable, true),
      notes: text(source.note),
    }));

  const itemIds = new Set(audit.items.map((item) => item.id));
  const findings = [...requirementFindings, ...sourceFindings].flatMap((finding) => {
    const sourceJoinId = finding.compliance_evaluation_requirement_source_id;
    const requirementId = finding.compliance_evaluation_requirement_id;
    const itemId = sourceJoinId !== null && sourceJoinId !== undefined
      ? `source:${id(sourceJoinId)}`
      : requirementId !== null && requirementId !== undefined ? id(requirementId) : null;
    if (!itemId || !itemIds.has(itemId)) return [];
    return [{
      id: id(finding.id),
      compliance_evaluation_id: audit.id,
      compliance_evaluation_requirement_id: itemId,
      department_id: id(finding.department_id),
      name: text(finding.name),
      description: text(finding.description),
      isnc: bool(finding.isnc, false),
      created_at: text(finding.created_at),
      scope_ref_id: Object.entries(audit.scopeLinkIds ?? {})
        .find(([, scopeId]) => scopeId === String(finding.compliance_evaluation_scope_id))?.[0],
    }];
  });

  return {
    audits: [audit],
    findings,
    laws: catalog.laws,
    scopeOptions: catalog.scopeOptions,
    departments: departments.map((department) => ({
      id: id(department.id),
      name: text(department.name),
    })),
  };
}

export function findRequirementSource(laws: readonly LawDefinition[], requirementId: string): string | undefined {
  return laws.find((law) => law.requirements.some((requirement) => requirement.id === requirementId))?.id;
}

export function scopeModel(category: ScopeOption["category"]): string {
  if (category === "location") return "Ledningssystemet\\Ledningssystemet\\Models\\Site";
  if (category === "asset") return "Ledningssystemet\\Ledningssystemet\\Models\\Asset";
  const models: Record<Exclude<ScopeOption["category"], "location" | "asset">, string> = {
    process: "Process",
    department: "Department",
    informationType: "InformationType",
    supplier: "Supplier",
    processActivity: "ProcessActivity",
    customer: "Customer",
  };
  return `Ledningssystemet\\Ledningssystemet\\Models\\${models[category]}`;
}
