import axios from "axios";
import { t } from "../../lib/i18n";
import type { AppAccess, ApprovalRecord, LibraryDocumentRecord, Version } from "./types";

export const internalDocumentType = "ledningssystemet/document";

export function documentVersions(document: LibraryDocumentRecord): Version[] {
  return Array.isArray(document.int_document_versions) ? document.int_document_versions : [];
}

export function latestVersion(document: LibraryDocumentRecord): Version | null {
  return [...documentVersions(document)].sort((a, b) =>
    Number(b.major_version) - Number(a.major_version) || Number(b.minor_version) - Number(a.minor_version),
  )[0] ?? null;
}

export function apiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message) return message;
    if (error.response?.status === 401) return t("Your session has expired. Please sign in again.");
    if (error.response?.status === 403) return t("You do not have permission to perform this action.");
  }
  return error instanceof Error ? error.message : t("The action could not be completed.");
}

async function loadDocumentVersions(id: string, access: AppAccess, signal: AbortSignal, includeLibraryDocument = false): Promise<ApprovalRecord[]> {
  const fields = [
    "id",
    "library_document_id",
    "major_version",
    "minor_version",
    "contents",
    "approver_id",
    "approved_at",
    "finished_at",
    "access",
    ...(includeLibraryDocument ? ["library_document"] : []),
  ];
  const response = await axios.get("/api/v1/crud/DocumentVersion", {
    signal,
    params: {
      approver_id: access.currentUserId,
      sort: "-major_version,-minor_version",
      "filter[library_document_id]": id,
      "fields[document_versions]": fields.join(","),
    },
    headers: { Accept: "application/json" },
  });
  const versions = response.data?.data ?? response.data;
  if (!Array.isArray(versions)) throw new Error(t("The server returned an unexpected response."));
  return versions;
}

async function loadDocumentFromVersion(id: string, access: AppAccess, signal: AbortSignal, versionId?: string): Promise<LibraryDocumentRecord> {
  const versions = await loadDocumentVersions(id, access, signal, true);
  let version = versionId ? versions.find(item => String(item.id) === versionId) : versions[0];
  if (!version && versionId) {
    const single = await axios.get(`/api/v1/crud/DocumentVersion/${encodeURIComponent(versionId)}`, {
      signal,
      headers: { Accept: "application/json" },
    });
    version = single.data;
    if (version) versions.push(version);
  }
  if (!version?.library_document || String(version.library_document.id) !== id) {
    throw new Error(t("The document could not be found."));
  }
  return {
    ...version.library_document,
    id,
    int_document_versions: versions,
  };
}

export async function loadDocument(id: string, access: AppAccess, signal: AbortSignal, versionId?: string): Promise<LibraryDocumentRecord> {
  let document: LibraryDocumentRecord | null = null;
  try {
    const response = await axios.get("/api/v1/crud/LibraryDocument", {
      signal,
      params: {
        "filter[id]": id,
        per_page: 1,
        responsible_user_id: access.currentUserId,
        approver_id: access.currentUserId,
        "fields[library_documents]": "id,name,description,contenttype,contentlength,filename,responsible_user_id,processes,status,access",
      },
      headers: { Accept: "application/json" },
    });
    const items = response.data?.data;
    if (Array.isArray(items) && items[0]) document = { ...items[0], id: String(items[0].id) };
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 403) throw error;
  }
  if (!document) return loadDocumentFromVersion(id, access, signal, versionId);
  if (document.contenttype !== internalDocumentType) return document;
  return { ...document, int_document_versions: await loadDocumentVersions(id, access, signal) };
}
