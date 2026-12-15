import React, { useRef, useState } from "react";
import axios from "axios";
import { useLoaderData, useNavigate, useParams, useRouteLoaderData } from "react-router-dom";
import ErrorPage from "../components/errorpage";
import { ComplianceEvaluation } from "../apps/complianceevaluation/index.tsx";
import {
    getApiErrorMessage,
    loadComplianceEvaluationCatalog,
    loadComplianceEvaluationDetail,
    loadComplianceEvaluationList,
    loadComplianceEvaluationScopes,
    loadApplicableRequirementSourceIds,
    scopeModel,
} from "../apps/complianceevaluation/lib/api";
import { t } from "../lib/i18n";

export async function loader({ request, params }) {
    return params.id
        ? loadComplianceEvaluationDetail(params.id, request.signal)
        : loadComplianceEvaluationList(request.signal);
}

function numericId(value, label) {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        throw new Error(t(":label does not have a valid ID.").replace(":label", t(label)));
    }
    return parsed;
}

function evaluationItem(data, auditId, itemId) {
    const audit = data.audits.find(item => item.id === auditId);
    const item = audit?.items.find(entry => entry.id === itemId);
    if (!audit || !item) throw new Error(t("The checkpoint was not found."));
    return { audit, item };
}

async function updateChecklistItem(data, auditId, itemId, patch) {
    const { item } = evaluationItem(data, auditId, itemId);
    const payload = {};
    if (patch.evaluated !== undefined) payload.evaluated = patch.evaluated;
    if (patch.applicable !== undefined) payload.applicable = patch.applicable;
    if (patch.notes !== undefined) payload.note = patch.notes;
    if (item.sourceLevel) {
        await axios.patch(`/api/v1/crud/ComplianceEvaluationRequirementSource/${numericId(item.evaluationSourceId, "The requirement source")}`, payload);
        return;
    }
    await axios.patch(`/api/v1/crud/ComplianceEvaluationRequirement/${numericId(item.id, "The requirement")}`, payload);
}

export function Component() {
    const data = useLoaderData();
    const dataRef = useRef(data);
    const writeQueues = useRef(new Map());
    dataRef.current = data;
    const access = useRouteLoaderData("app-root");
    const { id } = useParams();
    const navigate = useNavigate();
    const evaluationAccess = access?.models?.complianceEvaluation;
    const [catalog, setCatalog] = useState(null);
    const [programScopes, setProgramScopes] = useState(null);
    const catalogRef = useRef(null);

    const queueWrite = (key, write) => {
        const previous = writeQueues.current.get(key) ?? Promise.resolve();
        const current = previous.catch(() => {}).then(write);
        writeQueues.current.set(key, current);
        const removeQueue = () => {
            if (writeQueues.current.get(key) === current) writeQueues.current.delete(key);
        };
        void current.then(removeQueue, removeQueue);
        return current;
    };

    if (!evaluationAccess?.viewAny) {
        return (
            <ErrorPage
                errorType="pageLoadError"
                title={t("The page could not be loaded.")}
                text={t("You do not have permission to view this page.")}
                homeLabel={t("Go to homepage")}
                retryLabel={t("Retry")}
            />
        );
    }

    const loadCatalog = async () => {
        if (catalog) return catalog;
        const loaded = await loadComplianceEvaluationCatalog(undefined, programScopes ?? undefined);
        catalogRef.current = loaded;
        setCatalog(loaded);
        return loaded;
    };

    const loadProgram = async () => {
        const [scopes, sourceIds] = await Promise.all([
            programScopes ?? loadComplianceEvaluationScopes(),
            loadApplicableRequirementSourceIds(),
        ]);
        if (!programScopes) setProgramScopes(scopes);
        return sourceIds;
    };

    const createAudit = async (audit, payload) => {
        const sourceIds = [...new Set(payload.selectedLawIds)];
        if (sourceIds.length === 0) throw new Error(t("Select at least one requirement source."));

        const createdResponse = await axios.post("/api/v1/crud/ComplianceEvaluation", {
            name: audit.title,
            description: audit.description,
            participants: audit.auditor,
            startdate: audit.plannedDate,
        });
        const created = createdResponse.data;
        const evaluationId = numericId(created.id, "The evaluation");

        try {
            await axios.post(`/api/v1/crud/ComplianceEvaluation/${evaluationId}/generate`, {
                reqsources: sourceIds.map(sourceId => numericId(sourceId, "The requirement source")),
                include_requirements: payload.level === "requirement",
            });

            const scopeOptions = catalogRef.current?.scopeOptions ?? dataRef.current.scopeOptions;
            const selectedScopeIds = [
                ...audit.scope.locations,
                ...audit.scope.assets,
                ...audit.scope.processes,
                ...(audit.scope.others ?? []),
            ];
            await Promise.all(selectedScopeIds.map(scopeId => {
                const option = scopeOptions.find(item => item.id === scopeId);
                if (!option) throw new Error(t("A selected scope object was not found."));
                const scopeableId = scopeId.slice(scopeId.indexOf(":") + 1);
                return axios.post("/api/v1/crud/ComplianceEvaluationScope", {
                    compliance_evaluation_id: evaluationId,
                    scopeable_type: scopeModel(option.category),
                    scopeable_id: numericId(scopeableId, "The scope object"),
                });
            }));
        } catch (error) {
            try {
                await axios.delete(`/api/v1/crud/ComplianceEvaluation/${evaluationId}`);
            } catch (cleanupError) {
                throw new Error(
                    `${getApiErrorMessage(error)} ${t("The evaluation was partially saved and could not be deleted: :error").replace(":error", getApiErrorMessage(cleanupError))}`,
                );
            }
            throw new Error(getApiErrorMessage(error));
        }

        const savedData = await loadComplianceEvaluationDetail(String(evaluationId));
        dataRef.current = savedData;
        const savedAudit = savedData.audits.find(item => item.id === String(evaluationId));
        if (!savedAudit) throw new Error(t("The evaluation was saved but could not be loaded again."));
        return savedAudit;
    };

    const updateLawNote = async (auditId, lawId, note) => {
        const audit = dataRef.current.audits.find(item => item.id === auditId);
        const sourceJoinId = audit?.lawSourceJoinIds?.[lawId];
        if (!sourceJoinId) throw new Error(t("The requirement source is missing from the evaluation."));
        const id = numericId(sourceJoinId, "The requirement source");
        await queueWrite(`ComplianceEvaluationRequirementSource:${id}`, () => axios.patch(`/api/v1/crud/ComplianceEvaluationRequirementSource/${id}`, { note }));
    };

    const saveChecklistItem = (auditId, itemId, patch) => {
        const { item } = evaluationItem(dataRef.current, auditId, itemId);
        const model = item.sourceLevel ? "ComplianceEvaluationRequirementSource" : "ComplianceEvaluationRequirement";
        const id = numericId(item.sourceLevel ? item.evaluationSourceId : item.id, item.sourceLevel ? "The requirement source" : "The requirement");
        return queueWrite(`${model}:${id}`, () => updateChecklistItem(dataRef.current, auditId, itemId, patch));
    };

    const saveFinding = async (finding, payload, isUpdate) => {
        const audit = dataRef.current.audits.find(item => item.id === finding.compliance_evaluation_id);
        const target = payload.compliance_evaluation_requirement_id;
        const item = audit?.items.find(entry => entry.id === target);
        if (!item) throw new Error(t("The checkpoint for the observation was not found."));
        const relation = target.startsWith("source:")
            ? {
                compliance_evaluation_requirement_source_id: numericId(target.slice("source:".length), "The requirement source"),
            }
            : { compliance_evaluation_requirement_id: numericId(target, "The requirement") };
        const requestPayload = {
            ...relation,
            department_id: numericId(payload.department_id, "The department"),
            name: payload.name,
            description: payload.description,
            isnc: payload.isnc,
            compliance_evaluation_scope_id: payload.scope_ref_id
                ? numericId(audit.scopeLinkIds?.[payload.scope_ref_id], "The scope object")
                : null,
        };
        const response = isUpdate
            ? await axios.patch(`/api/v1/crud/ComplianceEvaluationFinding/${numericId(finding.id, "The observation")}`, requestPayload)
            : await axios.post("/api/v1/crud/ComplianceEvaluationFinding", requestPayload);
        return {
            ...finding,
            id: String(response.data.id),
            compliance_evaluation_requirement_id: item.id,
            department_id: String(response.data.department_id ?? requestPayload.department_id),
            created_at: String(response.data.created_at ?? finding.created_at),
        };
    };

    const deleteAudit = async (auditId) => {
        await axios.delete(`/api/v1/crud/ComplianceEvaluation/${numericId(auditId, "The evaluation")}`);
    };

    const completeRemainingInLaw = async (auditId, lawId) => {
        const audit = dataRef.current.audits.find(item => item.id === auditId);
        if (!audit) throw new Error(t("The evaluation was not found."));
        await Promise.all(audit.items
            .filter(item => item.lawId === lawId && !item.evaluated)
            .map(item => saveChecklistItem(auditId, item.id, { evaluated: true, applicable: true })));
    };

    const updateAuditSummary = async (auditId, summary) => {
        const id = numericId(auditId, "The evaluation");
        await queueWrite(`evaluation:${id}:summary`, () => axios.patch(`/api/v1/crud/ComplianceEvaluation/${id}`, { summary }));
    };

    const deleteFinding = async (findingId) => {
        await axios.delete(`/api/v1/crud/ComplianceEvaluationFinding/${numericId(findingId, "The observation")}`);
    };

    const onViewChange = (view, auditId) => {
        if (view === "detail" && auditId) navigate(`/compliance-evaluations/${auditId}`);
        else if (view === "overview" && id) navigate("/compliance-evaluations");
    };

    return (
        <ComplianceEvaluation
            initialAudits={data.audits}
            initialFindings={data.findings}
            laws={catalog?.laws ?? data.laws}
            scopeOptions={catalog?.scopeOptions ?? programScopes ?? data.scopeOptions}
            departments={data.departments}
            initialView={id ? "detail" : "overview"}
            initialAuditId={id}
            persistToLocalStorage={false}
            canEdit={evaluationAccess.create}
            canCreateFinding={access.models.complianceEvaluationFinding?.create === true}
            findingsEnabled={access.modules.finding}
            onCreateAudit={createAudit}
            onDeleteAudit={deleteAudit}
            onSetAuditState={async (auditId, patch) => {
                await axios.patch(`/api/v1/crud/ComplianceEvaluation/${numericId(auditId, "The evaluation")}`, patch);
            }}
            onEditAudit={async (auditId, patch) => {
                const scopeOptions = catalogRef.current?.scopeOptions ?? dataRef.current.scopeOptions;
                const selectedScopeIds = [
                    ...patch.scope.locations, ...patch.scope.assets, ...patch.scope.processes,
                    ...(patch.scope.others ?? []),
                ];
                const existingAudit = dataRef.current.audits.find(item => item.id === auditId);
                const existingScopeIds = existingAudit
                    ? [
                        ...existingAudit.scope.locations,
                        ...existingAudit.scope.assets,
                        ...existingAudit.scope.processes,
                        ...(existingAudit.scope.others ?? []),
                    ].sort()
                    : [];
                const scopeIds = [...selectedScopeIds].sort();
                const scopeChanged = scopeIds.length !== existingScopeIds.length ||
                    scopeIds.some((scopeId, index) => scopeId !== existingScopeIds[index]);

                await axios.patch(`/api/v1/crud/ComplianceEvaluation/${numericId(auditId, "The evaluation")}`, {
                    name: patch.title,
                    description: patch.description,
                    participants: patch.auditor,
                    startdate: patch.plannedDate,
                    scopes: selectedScopeIds.map(scopeId => {
                        const option = scopeOptions.find(item => item.id === scopeId);
                        if (!option) throw new Error(t("A selected scope object was not found."));
                        return {
                            scopeable_type: scopeModel(option.category),
                            scopeable_id: numericId(scopeId.slice(scopeId.indexOf(":") + 1), "The scope object"),
                        };
                    }),
                });
                const existingSourceIds = [...new Set(existingAudit?.selectedLawIds ?? [])].sort();
                const sourceIds = [...new Set(patch.selectedLawIds ?? [])].sort();
                const sourcesChanged = sourceIds.length !== existingSourceIds.length ||
                    sourceIds.some((sourceId, index) => sourceId !== existingSourceIds[index]);
                if (sourcesChanged || scopeChanged || (existingAudit && patch.level !== existingAudit.level)) {
                    await axios.post(`/api/v1/crud/ComplianceEvaluation/${numericId(auditId, "The evaluation")}/generate`, {
                        reqsources: sourceIds.map(sourceId => numericId(sourceId, "The requirement source")),
                        include_requirements: patch.level === "requirement",
                    });
                }
                const updated = await loadComplianceEvaluationDetail(auditId);
                dataRef.current = updated;
                if (!updated.audits[0]) throw new Error(t("The evaluation was saved but could not be loaded again."));
                return updated.audits[0];
            }}
            onRegenerateAudit={async (audit) => {
                await axios.post(`/api/v1/crud/ComplianceEvaluation/${numericId(audit.id, "The evaluation")}/generate`, {
                    reqsources: (audit.selectedLawIds ?? []).map(sourceId => numericId(sourceId, "The requirement source")),
                    include_requirements: audit.level === "requirement",
                });
                const updated = await loadComplianceEvaluationDetail(audit.id);
                dataRef.current = updated;
                if (!updated.audits[0]) throw new Error(t("The checklist was generated but could not be loaded again."));
                return updated.audits[0];
            }}
            onUpdateChecklistItem={saveChecklistItem}
            onCompleteRemainingInLaw={completeRemainingInLaw}
            onUpdateAuditSummary={updateAuditSummary}
            onUpdateLawNote={updateLawNote}
            onSaveFinding={saveFinding}
            onDeleteFinding={deleteFinding}
            onLoadReport={async (auditId) => {
                const response = await axios.get(`/api/v1/crud/ComplianceEvaluation/${numericId(auditId, "The evaluation")}/report`);
                if (typeof response.data?.markdown !== "string" || typeof response.data?.html !== "string") {
                    throw new Error(t("The report has an invalid format."));
                }
                return response.data;
            }}
            onLoadCatalog={loadCatalog}
            onLoadProgram={loadProgram}
            onLoadCatalogData={loadCatalog}
            onViewChange={onViewChange}
        />
    );
}
