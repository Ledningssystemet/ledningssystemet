import { useEffect, useRef, useState } from "react";
import axios from "axios";
import EditorJS, { type OutputData } from "@editorjs/editorjs";
import Header from "@editorjs/header";
import List from "@editorjs/list";
import Paragraph from "@editorjs/paragraph";
import { useBlocker } from "react-router-dom";
import { t } from "../../lib/i18n";
import { apiError } from "./api";
import type { Version } from "./types";

export function useDocumentEditor(version: Version, approverId: string, approverChanged: boolean, onSaved: () => Promise<void>) {
  const editorElement = useRef<HTMLDivElement>(null);
  const editorInstance = useRef<EditorJS | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocker = useBlocker(dirty || approverChanged);

  useEffect(() => {
    const element = editorElement.current;
    if (!element) {
      setError(t("The document editor could not be initialized."));
      return;
    }

    let data: OutputData;
    try {
      data = version.contents ? JSON.parse(version.contents) : { blocks: [] };
    } catch {
      setError(t("The saved document content is invalid."));
      return;
    }

    let disposed = false;
    let destroyed = false;
    let editor: EditorJS | null = null;
    const destroyEditor = () => {
      if (!editor || destroyed || typeof editor.destroy !== "function") return;
      destroyed = true;
      editor.destroy();
    };
    queueMicrotask(() => {
      if (disposed) return;
      let instance: EditorJS;
      try {
        instance = new EditorJS({
          holder: element,
          data,
          tools: {
            header: { class: Header, inlineToolbar: true },
            list: {
              class: List,
              inlineToolbar: true,
              config: { defaultStyle: "unordered" },
            },
            paragraph: { class: Paragraph, inlineToolbar: true },
          },
          onChange: () => {
            if (!disposed) setDirty(true);
          },
          readOnly: !version.access?.update || !!version.finished_at || !!version.approved_at,
        });
      } catch (editorError) {
        setError(apiError(editorError));
        return;
      }

      editor = instance;
      editorInstance.current = instance;
      void instance.isReady.then(
        () => {
          if (disposed) destroyEditor();
        },
        editorError => {
          if (!disposed && editorInstance.current === instance) setError(apiError(editorError));
        },
      );
    });
    return () => {
      disposed = true;
      if (editorInstance.current === editor) editorInstance.current = null;
      destroyEditor();
    };
  }, [version.id, version.contents, version.access?.update, version.finished_at, version.approved_at]);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let confirmed = false;
    const confirmDialog = (window as Window & {
      confirmDialog?: (title: string, message: string, onConfirm: () => void, options?: Record<string, unknown>) => void;
    }).confirmDialog;
    if (!confirmDialog) {
      blocker.reset();
      return;
    }
    confirmDialog(t("Unsaved changes"), t("Discard unsaved document changes?"), () => {
      confirmed = true;
      blocker.proceed();
    }, { warning: true, afterClose: () => { if (!confirmed) blocker.reset(); } });
  }, [blocker]);

  const save = async () => {
    const editor = editorInstance.current;
    if (!editor) throw new Error(t("The document editor could not be initialized."));
    await editor.isReady;
    const contents = await editor.save();
    await axios.patch(`/api/v1/crud/DocumentVersion/${encodeURIComponent(String(version.id))}`, {
      approver_id: approverId || null,
      contents: JSON.stringify(contents),
    });
    setDirty(false);
    await onSaved();
  };

  return {
    editorElement,
    dirty: dirty || approverChanged,
    saving,
    error,
    save: async () => {
      setSaving(true);
      setError(null);
      try {
        await save();
      } catch (saveError) {
        setError(apiError(saveError));
      } finally {
        setSaving(false);
      }
    },
  };
}
