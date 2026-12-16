import type { ModuleConfig } from "../../components/table/helpers/types";
import type { DataSource } from "../../components/table/helpers/api";
import { t } from "../../lib/i18n";
import { internalDocumentType } from "./api";
import type { LibraryDocumentRecord, ReferenceOption } from "./types";

type Options = {
  dataSource: DataSource;
  currentUserId: string;
  canCreate: boolean;
  canAssignUsers: boolean;
  canReadProcesses: boolean;
  referencesLoaded: boolean;
  users: ReferenceOption[];
  processes: ReferenceOption[];
  onOpen: (document: LibraryDocumentRecord) => void;
  onCreated: (id: string) => void;
};

export function createDocumentTableConfig({
  dataSource,
  currentUserId,
  canCreate,
  canAssignUsers,
  canReadProcesses,
  referencesLoaded,
  users,
  processes,
  onOpen,
  onCreated,
}: Options): ModuleConfig {
  const userOptions = users.length ? users : [{ id: Number(currentUserId), name: t("Me") }];
  const processOptions = processes.map(process => ({ value: String(process.id), label: process.name }));

  return {
    dataSource,
    listTitle: t("Document library"),
    titleKey: "name",
    subtitleKeys: ["description"],
    defaultView: "table",
    viewModes: { table: true, masterDetail: true, list: true },
    editMode: "popup",
    perPage: 25,
    pageSizeOptions: [10, 25, 50, 100],
    searchKeys: ["name", "description"],
    columns: [
      { key: "name", label: t("Name"), sortable: true, required: true, maxLength: 255 },
      { key: "description", label: t("Description"), type: "textarea" },
      {
        key: "filetype",
        apiField: false,
        apiWriteField: true,
        label: t("Document type"),
        type: "select",
        options: [
          { value: "document", label: t("Internal document") },
          { value: "file", label: t("Uploaded file") },
        ],
        form: "create",
        listHidden: true,
      },
      { key: "file", label: t("File"), type: "file", form: "both", listHidden: true },
      {
        key: "responsible_user_id",
        label: t("Responsible"),
        type: "select",
        options: userOptions.map(user => ({ value: String(user.id), label: user.name, disabled: user.enabled === false })),
        form: canAssignUsers && referencesLoaded ? "both" : "none",
        required: false,
        render: item => userOptions.find(user => String(user.id) === String(item.responsible_user_id))?.name
          ?? String(item.responsible_user_id ?? ""),
      },
      {
        key: "processes",
        label: t("Processes"),
        type: "select",
        multiple: true,
        options: processOptions,
        form: canReadProcesses && referencesLoaded ? "both" : "none",
      },
      { key: "contenttype", label: t("Type"), form: "none", listHidden: true },
      { key: "filename", label: t("File"), form: "none", listHidden: true },
      { key: "contentlength", label: t("Size"), form: "none", listHidden: true },
    ],
    tableColumns: ["name", "description", "responsible_user_id", "processes"],
    detailSections: [],
    filters: [],
    newItemDefaults: { filetype: "document", responsible_user_id: currentUserId, processes: [] },
    permissions: {
      create: canCreate,
      update: item => item.access?.update === true,
      delete: item => item.access?.delete === true,
    },
    formState: (draft, { isNew }) => ({
      hidden: isNew
        ? draft.filetype === "file" ? [] : ["file"]
        : draft.contenttype === internalDocumentType ? ["file"] : [],
      required: isNew && draft.filetype === "file" ? ["file"] : [],
      values: isNew && draft.filetype !== "file" ? { file: undefined } : undefined,
    }),
    events: {
      onCreated: item => onCreated(String(item.id)),
    },
    bulkActions: false,
    persistState: false,
    rowCommands: [
      { label: t("Open editor"), onClick: item => onOpen(item as LibraryDocumentRecord), visible: item => item.contenttype === internalDocumentType },
      {
        label: t("Download"),
        onClick: item => window.open(`/api/v1/LibraryDocument/${encodeURIComponent(String(item.id))}/download`, "_blank", "noopener"),
        visible: item => Number(item.contentlength) > 0,
      },
    ],
  };
}
