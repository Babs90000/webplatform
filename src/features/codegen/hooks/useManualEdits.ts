import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@/lib/api";
import { toast } from "@/store/toast";
import { findSitePage } from "../lib/previewDocument";
import { applyVisualEdit, type VisualEdit } from "../lib/visualEditor";
import { saveProjectFile, type ProjectFile } from "../services/codegenApi";
import { useStudioStore } from "../store/studioStore";
import { projectFilesKey } from "./useProjectFiles";

interface Change {
  path: string;
  before: string;
  after: string;
}

const MAX_UNDO = 30;

const contentIn = (files: ProjectFile[], path: string): string | undefined =>
  files.find((file) => file.path === path)?.content;

const reverse = (changes: Change[]): Change[] =>
  changes.map(({ path, before, after }) => ({ path, before: after, after: before }));

/** Retouches à la main : textes, images, blocs et code. */
export const useManualEdits = (projectId: string) => {
  const queryClient = useQueryClient();
  const files = useStudioStore((state) => state.files);
  /** Les enregistrements se suivent : le plus ancien n'écrase jamais le plus récent. */
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const [undoStack, setUndoStack] = useState<Change[][]>([]);
  const [isSaving, setIsSaving] = useState(false);

  /** Enregistre des fichiers ; en cas de refus, l'écran revient à l'état d'avant. */
  const save = useCallback(
    async (changes: Change[]): Promise<boolean> => {
      const store = useStudioStore;
      const show = (path: string, content: string): void =>
        store.getState().upsertFile(path, content);
      changes.forEach(({ path, after }) => show(path, after));

      const run = saving.current.then(async () => {
        for (const { path, after } of changes) await saveProjectFile(projectId, path, after);
      });
      const tail = run.catch(() => undefined);
      saving.current = tail;
      setIsSaving(true);
      try {
        await run;
        return true;
      } catch (err) {
        for (const { path, before, after } of changes) {
          // Une retouche plus récente a pu suivre : elle s'enregistre à son tour.
          if (contentIn(store.getState().files, path) === after) show(path, before);
        }
        toast.error(errorMessage(err, "Modification non enregistrée. Réessayez."));
        return false;
      } finally {
        if (saving.current === tail) {
          setIsSaving(false);
          const { studioProjectId, files: current } = store.getState();
          if (studioProjectId === projectId) {
            queryClient.setQueryData(projectFilesKey(projectId), current);
          }
        }
      }
    },
    [projectId, queryClient],
  );

  const saveUndoable = useCallback(
    async (changes: Change[]): Promise<boolean> => {
      const saved = await save(changes);
      if (saved) setUndoStack((stack) => [...stack, changes].slice(-MAX_UNDO));
      return saved;
    },
    [save],
  );

  const editVisually = useCallback(
    (edit: VisualEdit): boolean => {
      const state = useStudioStore.getState();
      const refuse = (message: string): boolean => {
        toast.error(message);
        state.reloadPreview();
        return false;
      };
      if (state.job) {
        return refuse("Un travail est en cours sur le site. Attendez sa fin pour le retoucher.");
      }
      const page = findSitePage(state.files, state.previewPage);
      const edited = page ? applyVisualEdit(state.files, page.path, edit) : [];
      if (edited.length === 0) {
        return refuse("Cet élément ne se modifie pas ici. Demandez-le dans la conversation.");
      }
      const changes = edited.map(({ path, content }) => ({
        path,
        before: contentIn(state.files, path) ?? "",
        after: content,
      }));
      void saveUndoable(changes).then((saved) => {
        if (saved && changes.length > 1) toast.success(`Modifié sur ${changes.length} pages.`);
      });
      return true;
    },
    [saveUndoable],
  );

  const saveCode = useCallback(
    async (path: string): Promise<void> => {
      const { drafts, files: current, setDraft } = useStudioStore.getState();
      const after = drafts[path];
      const before = contentIn(current, path);
      if (after === undefined || before === undefined) return;
      const saved = await saveUndoable([{ path, before, after }]);
      // Un refus ne fait pas perdre le code saisi.
      setDraft(path, saved ? null : after);
      if (saved) toast.success("Fichier enregistré.");
    },
    [saveUndoable],
  );

  const last = undoStack[undoStack.length - 1];
  /** Après un travail de l'IA, les retouches d'avant ne s'annulent plus une à une. */
  const canUndo =
    last !== undefined && last.every(({ path, after }) => contentIn(files, path) === after);

  const undo = useCallback(async (): Promise<void> => {
    if (!last || !canUndo) return;
    if (await save(reverse(last))) setUndoStack((stack) => stack.filter((entry) => entry !== last));
  }, [last, canUndo, save]);

  return { editVisually, saveCode, undo, canUndo, isSaving };
};
