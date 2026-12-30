import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { CodegenJobType, ProjectFile } from "../services/codegenApi";
import type { ReviewExpertScores } from "../lib/creativeCommittee";
import type { JobProgress } from "../lib/jobProgress";
import { findSitePage, listSitePages } from "../lib/previewDocument";
import type { PreviewViewport, PreviewZoomMode } from "../lib/previewViewport";

/** Demande du client à l'IA. */
export interface EditRequest {
  id: string;
  text: string;
  /** Image importée, à utiliser dans le site. */
  image?: string;
  /** Page affichée au moment de la demande. */
  page: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  tone?: "error" | "warning";
  /** Travail qui n'a pas abouti : il peut être relancé. */
  retry?: EditRequest | "generate" | "audit";
  /** Version du site d'avant cette intervention. */
  undo?: string;
  /** L'abonnement est en cause : on propose d'y aller. */
  billing?: boolean;
}

export interface StudioJob {
  /** `null` pendant le lancement. */
  id: string | null;
  type: CodegenJobType;
  progress: JobProgress;
  /** Faux tant que le serveur ne répond plus ; le travail continue chez lui. */
  online: boolean;
  cancelling: boolean;
}

/** Ce qui appartient à un projet et disparaît quand on en ouvre un autre. */
const emptyProject = {
  files: [] as ProjectFile[],
  /** Code modifié mais pas encore enregistré, par fichier. */
  drafts: {} as Record<string, string>,
  selectedPath: null as string | null,
  previewPage: "index.html",
  job: null as StudioJob | null,
  /** Demandes envoyées pendant un travail : elles partent l'une après l'autre. */
  queue: [] as EditRequest[],
  chatMessages: [] as ChatMessage[],
  /** Résultat du dernier travail. */
  statusMessage: "",
  expertScores: null as ReviewExpertScores | null,
  visualEditMode: false,
  previewFocus: false,
  previewViewport: "full" as PreviewViewport,
  previewZoom: "fit" as PreviewZoomMode,
  viewportMenuOpen: false,
  activeCustomPresetId: null as string | null,
};

type ProjectState = typeof emptyProject;

interface StudioState extends ProjectState {
  studioProjectId: string | null;
  codeVisible: boolean;
  /** Augmente à chaque « Actualiser l'aperçu ». */
  previewReload: number;

  setStudioProjectId: (projectId: string) => void;
  setFiles: (files: ProjectFile[]) => void;
  upsertFile: (path: string, content: string) => void;
  setDraft: (path: string, content: string | null) => void;
  selectPath: (path: string | null) => void;
  setPreviewPage: (page: string) => void;
  reloadPreview: () => void;
  addChatMessage: (message: Omit<ChatMessage, "id">) => void;
  removeFromQueue: (id: string) => void;
  setVisualEditMode: (on: boolean) => void;
  setCodeVisible: (visible: boolean) => void;
  setPreviewFocus: (on: boolean) => void;
  setPreviewViewport: (viewport: PreviewViewport) => void;
  setActiveCustomPresetId: (id: string | null) => void;
  setPreviewZoom: (zoom: PreviewZoomMode) => void;
  setViewportMenuOpen: (open: boolean) => void;
}

let lastId = 0;
export const nextId = (): string => `${Date.now().toString(36)}-${(lastId += 1)}`;

const contentOf = (files: ProjectFile[], path: string): string | undefined =>
  files.find((file) => file.path === path)?.content;

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      ...emptyProject,
      studioProjectId: null,
      codeVisible: false,
      previewReload: 0,

      setStudioProjectId: (projectId) =>
        set((state) =>
          state.studioProjectId && state.studioProjectId !== projectId
            ? { ...emptyProject, studioProjectId: projectId }
            : { studioProjectId: projectId },
        ),
      setFiles: (files) =>
        set((state) => ({
          files,
          // Un fichier réécrit entre-temps rend caduques les modifications en attente.
          drafts: Object.fromEntries(
            Object.entries(state.drafts).filter(
              ([path]) => contentOf(files, path) === contentOf(state.files, path),
            ),
          ),
          selectedPath: files.some((file) => file.path === state.selectedPath)
            ? state.selectedPath
            : (listSitePages(files)[0] ?? files[0]?.path ?? null),
          previewPage: findSitePage(files, state.previewPage)
            ? state.previewPage
            : (listSitePages(files)[0] ?? "index.html"),
        })),
      upsertFile: (path, content) =>
        set((state) => ({
          files: state.files.map((file) =>
            file.path === path
              ? { ...file, content, updated_at: new Date().toISOString() }
              : file,
          ),
        })),
      setDraft: (path, content) =>
        set((state) => {
          const others = Object.fromEntries(
            Object.entries(state.drafts).filter(([other]) => other !== path),
          );
          const unchanged = content === null || content === contentOf(state.files, path);
          return { drafts: unchanged ? others : { ...others, [path]: content } };
        }),
      selectPath: (path) => set({ selectedPath: path }),
      setPreviewPage: (page) => set({ previewPage: page }),
      reloadPreview: () => set((state) => ({ previewReload: state.previewReload + 1 })),
      addChatMessage: (message) =>
        set((state) => ({
          chatMessages: [...state.chatMessages, { ...message, id: nextId() }].slice(-200),
        })),
      removeFromQueue: (id) =>
        set((state) => ({ queue: state.queue.filter((request) => request.id !== id) })),
      setVisualEditMode: (on) => set({ visualEditMode: on }),
      setCodeVisible: (visible) => set({ codeVisible: visible }),
      setPreviewFocus: (on) =>
        set({ previewFocus: on, ...(on ? { codeVisible: false } : {}) }),
      setPreviewViewport: (viewport) =>
        set({
          previewViewport: viewport,
          previewZoom: "fit",
          ...(viewport !== "custom" ? { activeCustomPresetId: null } : {}),
        }),
      setActiveCustomPresetId: (id) => set({ activeCustomPresetId: id }),
      setPreviewZoom: (zoom) => set({ previewZoom: zoom }),
      setViewportMenuOpen: (open) => set({ viewportMenuOpen: open }),
    }),
    {
      name: "wp-studio-ui",
      version: 3,
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        studioProjectId: state.studioProjectId,
        chatMessages: state.chatMessages,
        queue: state.queue,
        selectedPath: state.selectedPath,
        previewPage: state.previewPage,
        previewViewport: state.previewViewport,
        activeCustomPresetId: state.activeCustomPresetId,
      }),
      // Les versions précédentes n'avaient ni identifiants de message ni file d'attente.
      migrate: () => ({
        studioProjectId: null,
        chatMessages: [],
        queue: [],
        selectedPath: null,
        previewPage: "index.html",
        previewViewport: "full" as const,
        activeCustomPresetId: null,
      }),
    },
  ),
);
