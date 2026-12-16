import React, { useEffect, useRef, useState } from "react";
import { Btn, Icon, Input, Label, SectionTitle, Select } from "../../components/ui";
import { crud } from "../../components/table/helpers/api";
import { t } from "../../lib/i18n";
import { apiError } from "./api";
import { useDocumentEditor } from "./useDocumentEditor";
import type { AppAccess, LibraryDocumentRecord, ReferenceOption, Version } from "./types";

type JQuerySelect = {
  on: (eventName: string, callback: () => void) => JQuerySelect;
  off: (eventName: string) => JQuerySelect;
  val: () => string | string[] | null;
};
type JQueryWindow = Window & { $?: (element: HTMLSelectElement) => JQuerySelect };

export function DocumentEditorPanel({
  document,
  version,
  access,
  publishers,
  publishersLoaded,
  onRefresh,
  onBack,
}: {
  document: LibraryDocumentRecord;
  version: Version;
  access: AppAccess;
  publishers: ReferenceOption[];
  publishersLoaded: boolean;
  onRefresh: () => Promise<void>;
  onBack: () => void;
}) {
  const approverSelect = useRef<HTMLDivElement>(null);
  const [approverId, setApproverId] = useState(String(version.approver_id ?? ""));
  useEffect(() => setApproverId(String(version.approver_id ?? "")), [version.id, version.approver_id]);
  const approverChanged = approverId !== String(version.approver_id ?? "");
  const editor = useDocumentEditor(version, approverId, approverChanged, onRefresh);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isDraft = !version.approved_at && Number(version.minor_version) > 0;
  const canEdit = isDraft && !!version.access?.update && !version.finished_at;
  const responsible = String(document.responsible_user_id ?? "") === String(access.currentUserId);
  const approver = String(version.approver_id ?? "") === String(access.currentUserId);
  const canFinish = canEdit && responsible && !!version.approver_id;
  const canApprove = !version.approved_at && !!version.finished_at && approver;
  const canReject = !version.approved_at && !!version.finished_at && approver;
  const canWithdraw = !version.approved_at && !!version.finished_at && responsible;
  const canDelete = isDraft && !!version.access?.delete;
  useEffect(() => {
    if (!canEdit || !publishersLoaded) return;
    const element = approverSelect.current?.querySelector("select");
    const jquery = (window as JQueryWindow).$;
    if (!element || !jquery) return;
    const select = jquery(element);
    select.on("change.documentApprover", () => setApproverId(String(select.val() ?? "")));
    return () => { select.off(".documentApprover"); };
  }, [canEdit, publishersLoaded]);

  const runAction = async (action: string) => {
    setWorking(true);
    setActionError(null);
    try {
      await crud.action({ baseUrl: "/api/v1/crud", model: "DocumentVersion" }, String(version.id), action);
      await onRefresh();
    } catch (error) {
      setActionError(apiError(error));
    } finally {
      setWorking(false);
    }
  };

  const deleteDraft = async () => {
    setWorking(true);
    setActionError(null);
    try {
      await crud.remove({ baseUrl: "/api/v1/crud", model: "DocumentVersion" }, String(version.id));
      await onRefresh();
    } catch (error) {
      setActionError(apiError(error));
    } finally {
      setWorking(false);
    }
  };

  const confirmAction = (action: string, title: string) => {
    const confirmDialog = (window as Window & {
      confirmDialog?: (title: string, message: string, onConfirm: () => void, options?: Record<string, unknown>) => void;
    }).confirmDialog;
    if (confirmDialog) confirmDialog(title, t("Are you sure?"), () => void runAction(action), { warning: true });
    else if (window.confirm(`${title}?`)) void runAction(action);
  };

  const preview = () => window.open(`/api/v1/crud/DocumentVersion/${encodeURIComponent(String(version.id))}/pdfpreview`, "_blank", "noopener");

  return <div className="mt-4">
    <SectionTitle title={`${t("Edit")} ${document.name} v${version.major_version}.${version.minor_version}`} action={
      <Btn variant="outline" onClick={onBack}><Icon name="arrow_back" />{t("Back to document library")}</Btn>
    } />
    <div className="d-flex flex-wrap gap-2 mb-3">
      {canEdit && <Btn onClick={() => void editor.save()} disabled={editor.saving || working}>
        <Icon name="save" />{editor.saving ? t("Saving…") : t("Save draft")}
      </Btn>}
      <Btn variant="outline" onClick={preview} disabled={working || editor.dirty || !version.contents}>
        <Icon name="visibility" />{t("Preview PDF")}
      </Btn>
      {canFinish && <Btn variant="warning" disabled={working || editor.dirty} onClick={() => confirmAction("finish", t("Finish and request approval"))}>
        <Icon name="task_alt" />{t("Finish and request approval")}
      </Btn>}
      {canApprove && <Btn variant="primary" disabled={working || editor.dirty} onClick={() => confirmAction("approve", t("Approve and publish"))}>
        <Icon name="publish" />{t("Approve and publish")}
      </Btn>}
      {canReject && <Btn variant="danger" disabled={working || editor.dirty} onClick={() => confirmAction("reject", t("Reject version"))}>
        <Icon name="block" />{t("Reject version")}
      </Btn>}
      {canWithdraw && <Btn variant="outline" disabled={working || editor.dirty} onClick={() => confirmAction("withdraw", t("Withdraw approval request"))}>
        <Icon name="undo" />{t("Withdraw approval request")}
      </Btn>}
      {canDelete && <Btn variant="danger" disabled={working || editor.dirty} onClick={() => {
        const confirmDialog = (window as Window & {
          confirmDialog?: (title: string, message: string, onConfirm: () => void, options?: Record<string, unknown>) => void;
        }).confirmDialog;
        if (confirmDialog) confirmDialog(t("Delete draft"), t("Are you sure?"), () => void deleteDraft(), { warning: true });
        else if (window.confirm(t("Delete draft?"))) void deleteDraft();
      }}><Icon name="delete" />{t("Delete draft")}</Btn>}
    </div>
    {editor.dirty && <p role="status" className="alert alert-warning">{t("You have unsaved changes.")}</p>}
    {(editor.error || actionError) && <p role="alert" className="alert alert-danger">{editor.error ?? actionError}</p>}
    <Label text={t("Approver")}>
      {canEdit && publishersLoaded
        ? <div ref={approverSelect}>
          <Select value={approverId} onChange={event => setApproverId(event.currentTarget.value)}>
            <option value="">{t("No approver")}</option>
            {publishers.map(publisher => <option key={publisher.id} value={publisher.id}>{publisher.name}</option>)}
            {approverId && !publishers.some(publisher => String(publisher.id) === approverId)
              && <option value={approverId}>{approverId}</option>}
          </Select>
        </div>
        : <Input value={publishers.find(publisher => String(publisher.id) === String(version.approver_id))?.name ?? String(version.approver_id ?? "")} readOnly aria-readonly="true" />}
    </Label>
    <div ref={editor.editorElement} id="editorJscontainer" />
  </div>;
}
