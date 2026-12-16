import type { Item } from "../../components/table/helpers/types";

export type Version = {
  id: string | number;
  major_version: number;
  minor_version: number;
  contents: string | null;
  approver_id: string | number | null;
  approved_at: string | null;
  finished_at: string | null;
  access?: { update?: boolean; delete?: boolean; read?: boolean };
};

export type LibraryDocumentRecord = Item & {
  name: string;
  description: string | null;
  contenttype: string;
  contentlength: number;
  filename: string;
  responsible_user_id: string | number | null;
  processes: { id: string | number; name: string }[] | string[];
  int_document_versions?: Version[];
  access?: { update?: boolean; delete?: boolean; read?: boolean };
  status?: { level?: string; text?: string };
};

export type ApprovalRecord = Version & {
  library_document_id: string | number;
  library_document?: LibraryDocumentRecord;
};

export type ReferenceOption = { id: number; name: string; enabled?: boolean };
export type SystemRoles = { documentpublishers: ReferenceOption[]; riskowners: ReferenceOption[] };

export type AppAccess = {
  currentUserId: number;
  permissions: string[];
  models: Record<string, { viewAny?: boolean; create?: boolean }>;
  modules: Record<string, boolean>;
};
