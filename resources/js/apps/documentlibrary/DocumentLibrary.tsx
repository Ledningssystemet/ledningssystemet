import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { useNavigate, useParams, useRouteLoaderData, useSearchParams } from "react-router-dom";
import { TableModule } from "../../components/table/TableModule";
import { applyTableConfigExtensions } from "../../components/table/configExtensions";
import type { ModuleController } from "../../components/table/helpers/types";
import { Btn, Card, Icon, SectionTitle } from "../../components/ui";
import { t } from "../../lib/i18n";
import { crud } from "../../components/table/helpers/api";
import { apiError, documentVersions, latestVersion, loadDocument, internalDocumentType } from "./api";
import { DocumentEditorPanel } from "./DocumentEditorPanel";
import { createDocumentTableConfig } from "./documentTableConfig";
import type { AppAccess, LibraryDocumentRecord, ReferenceOption, SystemRoles, Version } from "./types";

export function DocumentLibrary() {
  const access = useRouteLoaderData("app-root") as AppAccess;
  const { documentId } = useParams();
  const [searchParams] = useSearchParams();
  const versionId = searchParams.get("versionId") ?? undefined;
  const navigate = useNavigate();
  const tableController = useRef<ModuleController | null>(null);
  const creatingDraftIds = useRef(new Set<string>());
  const [detail, setDetail] = useState<LibraryDocumentRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [processes, setProcesses] = useState<ReferenceOption[]>([]);
  const [users, setUsers] = useState<ReferenceOption[]>([]);
  const [publishers, setPublishers] = useState<ReferenceOption[]>([]);
  const [referencesLoaded, setReferencesLoaded] = useState(false);
  const [publishersLoaded, setPublishersLoaded] = useState(false);

  const canViewAll = access.models.libraryDocument?.viewAny === true
    || access.permissions.some(permission => ["documents.read", "documents.edit"].includes(permission));
  const canCreate = access.models.libraryDocument?.create === true;
  const canAssignUsers = access.models.user?.viewAny === true;
  const canReadProcesses = access.models.process?.viewAny === true;
  const currentUserId = String(access.currentUserId);
  const dataSource = useMemo(() => ({
    baseUrl: "/api/v1/crud",
    model: "LibraryDocument",
    sort: ["name"],
    fields: ["access", "status"],
    params: {
      ...(!canViewAll ? {
        responsible_user_id: currentUserId,
        "filter[responsible_user_id]": currentUserId,
      } : {}),
    },
  }), [currentUserId, canViewAll]);


  useEffect(() => {
    const controller = new AbortController();
    const loadReferences = async () => {
      setReferencesLoaded(false);
      setPublishersLoaded(false);
      setOptionsError(null);
      try {
        const [processResponse, userResponse] = await Promise.all([
          canReadProcesses
            ? axios.get("/api/v1/crud/Process", { params: { per_page: 500, sort: "name", "fields[_]": "id,name" }, signal: controller.signal })
            : Promise.resolve({ data: { data: [] } }),
          canAssignUsers
            ? axios.get("/api/v1/crud/User", { params: { per_page: 500, sort: "name", "fields[_]": "id,name,enabled" }, signal: controller.signal })
            : Promise.resolve({ data: { data: [] } }),
        ]);
        if (controller.signal.aborted) return;
        if (!Array.isArray(processResponse.data?.data) || !Array.isArray(userResponse.data?.data)) {
          throw new Error(t("Reference options could not be loaded."));
        }
        setProcesses(processResponse.data.data);
        setUsers(userResponse.data.data);
        setReferencesLoaded(true);
      } catch (error) {
        if (!controller.signal.aborted) {
          setReferencesLoaded(false);
          setOptionsError(apiError(error));
        }
      }
      try {
        const roleResponse = await axios.get<SystemRoles>("/api/v1/systemroles", { signal: controller.signal });
        if (!controller.signal.aborted) {
          if (!Array.isArray(roleResponse.data?.documentpublishers)) {
            throw new Error(t("Approver options could not be loaded."));
          }
          setPublishers(roleResponse.data.documentpublishers);
          setPublishersLoaded(true);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPublishersLoaded(false);
          setOptionsError(apiError(error));
        }
      }
    };
    void loadReferences();
    return () => controller.abort();
  }, [canReadProcesses, canAssignUsers]);

  const refreshDetail = async () => {
    if (!documentId) return;
    if (versionId) navigate(`/documentlibrary/${encodeURIComponent(documentId)}`, { replace: true });
    const updated = await loadDocument(documentId, access, new AbortController().signal);
    setDetail(updated);
    tableController.current?.reload();
  };

  useEffect(() => {
    if (!documentId) {
      setDetail(null);
      setDetailError(null);
      setActionError(null);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);
    loadDocument(documentId, access, controller.signal, versionId)
      .then(value => { if (!controller.signal.aborted) setDetail(value); })
      .catch(error => { if (!controller.signal.aborted) setDetailError(apiError(error)); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [documentId, access.currentUserId, versionId]);

  const openDocument = (document: LibraryDocumentRecord) => navigate(`/documentlibrary/${encodeURIComponent(String(document.id))}`);
  const backToLibrary = () => {
    setActionError(null);
    setDetailError(null);
    navigate("/documentlibrary");
  };
  const createDraft = async (document: LibraryDocumentRecord) => {
    const documentIdValue = String(document.id);
    if (creatingDraftIds.current.has(documentIdValue)) return;
    creatingDraftIds.current.add(documentIdValue);
    setActionError(null);
    try {
      const version = await crud.action(
        { baseUrl: "/api/v1/crud", model: "LibraryDocument" },
        documentIdValue,
        "createDraftVersion",
      ) as Version;
      if (!version?.id) throw new Error(t("The draft was created but could not be opened."));
      const updated = await loadDocument(documentIdValue, access, new AbortController().signal);
      setDetail(updated);
      setDetailError(null);
      tableController.current?.reload();
      navigate(`/documentlibrary/${encodeURIComponent(documentIdValue)}`);
    } catch (error) {
      try {
        const updated = await loadDocument(documentIdValue, access, new AbortController().signal);
        const latest = latestVersion(updated);
        if (latest && !latest.approved_at && Number(latest.minor_version) > 0) {
          setDetail(updated);
          setDetailError(null);
          tableController.current?.reload();
          navigate(`/documentlibrary/${encodeURIComponent(documentIdValue)}`);
          return;
        }
      } catch {
        // Keep the original action error when the document cannot be reloaded.
      }
      setActionError(apiError(error));
    } finally {
      creatingDraftIds.current.delete(documentIdValue);
    }
  };

  const tableConfig = applyTableConfigExtensions("document-library", createDocumentTableConfig({
    dataSource,
    currentUserId,
    canCreate,
    canAssignUsers,
    canReadProcesses,
    referencesLoaded,
    users,
    processes,
    onOpen: openDocument,
    onCreated: id => navigate(`/documentlibrary/${encodeURIComponent(id)}`),
  }));

  const selectedVersion = detail
    ? versionId
      ? documentVersions(detail).find(version => String(version.id) === versionId) ?? latestVersion(detail)
      : latestVersion(detail)
    : null;
  const isInternalDocument = detail?.contenttype === internalDocumentType;
  const hasDraft = !!selectedVersion && !selectedVersion.approved_at && Number(selectedVersion.minor_version) > 0;
  const canCreateDraft = !!detail && (!selectedVersion || Number(selectedVersion.minor_version) === 0)
    && detail.access?.update === true;

  return <div className="container-fluid">
    {documentId ? <>
      {detailLoading && <p role="status">{t("Loading data…")}</p>}
      {detailError && <p role="alert" className="alert alert-danger">{detailError}</p>}
      {optionsError && <p role="alert" className="alert alert-warning">{optionsError}</p>}
      {actionError && <p role="alert" className="alert alert-danger">{actionError}</p>}
      {detail && isInternalDocument && hasDraft && selectedVersion && <Card className="mt-4">
        <DocumentEditorPanel
          document={detail}
          version={selectedVersion}
          access={access}
          publishers={publishers}
          publishersLoaded={publishersLoaded}
          onRefresh={refreshDetail}
          onBack={backToLibrary}
        />
      </Card>}
      {detail && !(isInternalDocument && hasDraft && selectedVersion) && <Card className="mt-4">
        <SectionTitle title={detail.name} action={
          <div className="d-flex flex-wrap gap-2">
            {detail.contentlength > 0 && <Btn variant="outline" onClick={() => window.open(`/api/v1/LibraryDocument/${encodeURIComponent(String(detail.id))}/download`, "_blank", "noopener")}>
              <Icon name="download" />{t("Download")}
            </Btn>}
            <Btn variant="outline" onClick={backToLibrary}><Icon name="close" />{t("Back to document library")}</Btn>
          </div>
        } />
        {detail.description && <p>{detail.description}</p>}
        {!isInternalDocument && <p>{t("This uploaded file is not an editable internal document.")}</p>}
        {isInternalDocument && !hasDraft && canCreateDraft && <div className="mt-3">
          <p>{t("There is no draft version for this document.")}</p>
          <Btn onClick={() => void createDraft(detail)}><Icon name="note_add" />{t("Create draft version")}</Btn>
        </div>}
        {isInternalDocument && !hasDraft && !canCreateDraft && <p>{t("There is no draft version for this document.")}</p>}
      </Card>}
    </> : <>
      {optionsError && <p role="alert" className="alert alert-warning">{optionsError}</p>}
      {actionError && <p role="alert" className="alert alert-danger">{actionError}</p>}
      <TableModule config={tableConfig} data={[]} controllerRef={tableController} />
    </>}
  </div>;
}
