"use client";

import React, { use, useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useShallow } from "zustand/react/shallow";
import { AuthGuard } from "@/shared/components/AuthGuard";
import { useProject } from "@/features/projects/hooks/useProjects";
import { StudioLayout } from "@/features/codegen/components/StudioLayout";
import { StudioToolbar } from "@/features/codegen/components/StudioToolbar";
import { FileTree } from "@/features/codegen/components/FileTree";
import { CodeView } from "@/features/codegen/components/CodeView";
import { StudioPreviewPanel } from "@/features/codegen/components/StudioPreviewPanel";
import { BuilderChat } from "@/features/codegen/components/BuilderChat";
import { ImageReplaceModal } from "@/features/codegen/components/ImageReplaceModal";
import { SiteSettingsModal } from "@/features/codegen/components/SiteSettingsModal";
import { PublishModal } from "@/features/projects/components/PublishModal";
import { StudioShortcutsModal } from "@/features/codegen/components/StudioShortcutsModal";
import { CustomViewportModal } from "@/features/codegen/components/CustomViewportModal";
import { useCustomPreviewPresets } from "@/features/codegen/hooks/useCustomPreviewPresets";
import { useProjectFiles } from "@/features/codegen/hooks/useProjectFiles";
import { useCodegenStream } from "@/features/codegen/hooks/useCodegenStream";
import { usePreviewBundle } from "@/features/codegen/hooks/usePreviewBundle";
import { useStudioShortcuts } from "@/features/codegen/hooks/useStudioShortcuts";
import { useStudioStore } from "@/features/codegen/store/studioStore";
import { cyclePreviewViewport } from "@/features/codegen/lib/previewViewport";
import type { PreviewViewport } from "@/features/codegen/lib/previewViewport";
import type { CustomPreviewPreset } from "@/features/codegen/lib/customPreviewPresets";
import { findCustomPreviewPreset } from "@/features/codegen/lib/customPreviewPresets";
import { briefSiteUrl } from "@/features/codegen/lib/siteReimport";
import {
  fetchActiveCodegenJob,
  listProjectAssets,
  saveProjectFile,
  uploadProjectAsset,
} from "@/features/codegen/services/codegenApi";
import {
  getProjectStudioPath,
} from "@/lib/projectRoutes";
import {
  getCachedPreviewHtml,
  mergeFilesForPreview,
} from "@/features/codegen/lib/previewBundleCache";
import { applyVisualEdit, applyVisualMove, type VisualMovePosition } from "@/features/codegen/lib/visualEditor";
import { toast } from "@/store/toast";

interface StudioPageProps {
  params: Promise<{ id: string }>;
}

const autoGenerateStorageKey = (projectId: string): string =>
  `wp-studio-auto-generate-${projectId}`;

const StudioContent: React.FC<{ projectId: string }> = ({ projectId }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: project, refetch: refetchProject } = useProject(projectId);
  const { data: serverFiles, refetch, isFetched: filesFetched } =
    useProjectFiles(projectId);
  const { generate, edit, auditQuality, isBusy, refreshPreview } = useCodegenStream(projectId);
  const [isSaving, setIsSaving] = useState(false);
  const [autoGenerateStarted, setAutoGenerateStarted] = useState(false);
  const [qualityMode, setQualityMode] = useState<"fast" | "premium">("fast");
  const qualityModeRef = React.useRef(qualityMode);
  qualityModeRef.current = qualityMode;
  const [styleOverride, setStyleOverride] = useState<string | undefined>();
  React.useEffect(() => {
    const stored = sessionStorage.getItem("wp-style-override");
    if (stored) setStyleOverride(stored);
  }, []);
  const styleOverrideRef = React.useRef(styleOverride);
  styleOverrideRef.current = styleOverride;
  const shouldAutoGenerate = searchParams.get("generate") === "1";

  usePreviewBundle(projectId, isBusy);

  const {
    files,
    streamingPaths,
    selectedPath,
    previewPage,
    statusMessage,
    chatMessages,
    visualEditMode,
    codeVisible,
    previewFocus,
    previewViewport,
    viewportMenuOpen,
    activeCustomPresetId,
    committeeReviewActive,
    expertScores,
    setStudioProjectId,
    setFiles,
    selectPath,
    setPreviewPage,
    setPreviewHtml,
    upsertFile,
    setVisualEditMode,
    setCodeVisible,
    setPreviewFocus,
    setPreviewViewport,
    setActiveCustomPresetId,
    setViewportMenuOpen,
  } = useStudioStore(
    useShallow((state) => ({
      files: state.files,
      streamingPaths: state.streamingPaths,
      selectedPath: state.selectedPath,
      previewPage: state.previewPage,
      statusMessage: state.statusMessage,
      chatMessages: state.chatMessages,
      visualEditMode: state.visualEditMode,
      codeVisible: state.codeVisible,
      previewFocus: state.previewFocus,
      previewViewport: state.previewViewport,
      viewportMenuOpen: state.viewportMenuOpen,
      activeCustomPresetId: state.activeCustomPresetId,
      committeeReviewActive: state.committeeReviewActive,
      expertScores: state.expertScores,
      setStudioProjectId: state.setStudioProjectId,
      setFiles: state.setFiles,
      selectPath: state.selectPath,
      setPreviewPage: state.setPreviewPage,
      setPreviewHtml: state.setPreviewHtml,
      upsertFile: state.upsertFile,
      setVisualEditMode: state.setVisualEditMode,
      setCodeVisible: state.setCodeVisible,
      setPreviewFocus: state.setPreviewFocus,
      setPreviewViewport: state.setPreviewViewport,
      setActiveCustomPresetId: state.setActiveCustomPresetId,
      setViewportMenuOpen: state.setViewportMenuOpen,
    })),
  );

  const [pendingImage, setPendingImage] = useState<{
    path: string;
    mode: "image" | "background";
    current?: string;
  } | null>(null);
  const loadLibrary = useCallback(() => listProjectAssets(projectId), [projectId]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [customViewportOpen, setCustomViewportOpen] = useState(false);
  const { presets: customPresets, savePreset, deletePreset } =
    useCustomPreviewPresets();

  useEffect(() => {
    setStudioProjectId(projectId);
  }, [projectId, setStudioProjectId]);

  useEffect(() => {
    if (serverFiles && serverFiles.length > 0) {
      setFiles(serverFiles);
      // Re-sélectionne si aucun fichier choisi OU si le chemin persisté
      // pointe vers un fichier absent (projet précédent / sessionStorage périmé).
      const pathExists =
        selectedPath && serverFiles.some((f) => f.path === selectedPath);
      if (!pathExists) {
        selectPath(serverFiles[0].path);
      }
    }
  }, [serverFiles, setFiles, selectPath, selectedPath]);

  const clearGenerateQueryParam = useCallback(() => {
    if (!shouldAutoGenerate) return;
    router.replace(getProjectStudioPath(projectId), { scroll: false });
  }, [router, projectId, shouldAutoGenerate]);

  useEffect(() => {
    if (!shouldAutoGenerate || autoGenerateStarted || !project || !filesFetched) {
      return;
    }

    void (async () => {
      if (
        typeof sessionStorage !== "undefined" &&
        sessionStorage.getItem(autoGenerateStorageKey(projectId)) === "1"
      ) {
        clearGenerateQueryParam();
        return;
      }

      if (serverFiles && serverFiles.length > 0) {
        clearGenerateQueryParam();
        return;
      }

      try {
        const { job } = await fetchActiveCodegenJob(projectId);
        if (job && (job.status === "queued" || job.status === "running")) {
          clearGenerateQueryParam();
          return;
        }
      } catch {
        // pas de job actif
      }

      setAutoGenerateStarted(true);
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem(autoGenerateStorageKey(projectId), "1");
      }
      clearGenerateQueryParam();
      void generate({
        quality_mode: qualityModeRef.current,
        style_override: styleOverrideRef.current,
      });
    })();
  }, [
    shouldAutoGenerate,
    autoGenerateStarted,
    project,
    filesFetched,
    serverFiles,
    projectId,
    generate,
    clearGenerateQueryParam,
  ]);

  const selectedFile = useMemo(
    () => files.find((f) => f.path === selectedPath) ?? null,
    [files, selectedPath],
  );

  const selectedContent = useMemo(() => {
    if (!selectedPath) return "";
    return streamingPaths[selectedPath] ?? selectedFile?.content ?? "";
  }, [selectedPath, streamingPaths, selectedFile?.content]);

  const handleSaveFile = useCallback(async () => {
    if (!selectedPath || !selectedFile) return;
    setIsSaving(true);
    try {
      await saveProjectFile(projectId, selectedPath, selectedContent);
      await refetch();
      await refreshPreview();
      toast.success("Fichier enregistré");
    } catch {
      toast.error("Échec de l'enregistrement");
    } finally {
      setIsSaving(false);
    }
  }, [selectedPath, selectedFile, selectedContent, projectId, refetch, refreshPreview]);

  const handlePreviewNavigate = useCallback(
    (path: string) => {
      setPreviewPage(path);
      const state = useStudioStore.getState();
      state.flushStreamingToFiles();
      const merged = mergeFilesForPreview(state.files, state.streamingPaths);
      const customWidth =
        state.previewViewport === "custom"
          ? findCustomPreviewPreset(state.activeCustomPresetId)?.width ?? null
          : null;
      const html = getCachedPreviewHtml(
        merged,
        path,
        projectId,
        state.previewViewport,
        customWidth,
      );
      if (html) {
        setPreviewHtml(html);
      } else {
        toast.error("Page introuvable dans l'aperçu");
      }
    },
    [projectId, setPreviewPage, setPreviewHtml],
  );

  const persistPageEdit = useCallback(
    async (
      kind: "text" | "image" | "background",
      path: string,
      value: string,
      alt?: string,
      current?: string,
    ) => {
      const pageFile = files.find((f) => f.path === previewPage) ?? null;
      const pageContent = streamingPaths[previewPage] ?? pageFile?.content ?? "";
      if (!pageContent) {
        toast.error("Page introuvable pour l'édition");
        return;
      }

      const updated = applyVisualEdit(pageContent, {
        kind,
        path,
        value,
        alt,
        current,
      });
      if (!updated) {
        toast.error("Élément introuvable — actualisez l'aperçu");
        return;
      }

      upsertFile(previewPage, updated);
      try {
        await saveProjectFile(projectId, previewPage, updated);
        if (kind === "image" || kind === "background") await refreshPreview();
      } catch {
        toast.error("Échec de l'enregistrement de la modification");
      }
    },
    [files, streamingPaths, previewPage, projectId, upsertFile, refreshPreview],
  );

  const handleEditText = useCallback(
    (path: string, value: string) => {
      void persistPageEdit("text", path, value);
    },
    [persistPageEdit],
  );

  const handleMoveElement = useCallback(
    async (
      fromPath: string,
      toPath: string,
      position: VisualMovePosition,
    ) => {
      const pageFile = files.find((f) => f.path === previewPage) ?? null;
      const pageContent = streamingPaths[previewPage] ?? pageFile?.content ?? "";
      if (!pageContent) {
        toast.error("Page introuvable pour le déplacement");
        return;
      }

      const updated = applyVisualMove(pageContent, {
        fromPath,
        toPath,
        position,
      });
      if (!updated) {
        toast.error(
          "Déplacement impossible — vérifiez le type de bloc (section vs carte) et évitez nav/footer",
        );
        return;
      }

      upsertFile(previewPage, updated);
      try {
        await saveProjectFile(projectId, previewPage, updated);
        await refreshPreview();
        toast.success("Bloc déplacé");
      } catch {
        toast.error("Échec de l'enregistrement du déplacement");
      }
    },
    [files, streamingPaths, previewPage, projectId, upsertFile, refreshPreview],
  );

  const handleImageConfirm = useCallback(
    async (url: string, alt?: string) => {
      if (!pendingImage) return;
      const { path, mode, current } = pendingImage;
      setPendingImage(null);
      await persistPageEdit(mode, path, url, alt, current);
    },
    [pendingImage, persistPageEdit],
  );

  const handleSelectFile = useCallback(
    (path: string) => {
      selectPath(path);
      setCodeVisible(true);
    },
    [selectPath, setCodeVisible],
  );

  const handleCodeChange = useCallback(
    (content: string) => {
      if (selectedPath) upsertFile(selectedPath, content);
    },
    [selectedPath, upsertFile],
  );

  const handleToggleVisualEdit = useCallback(() => {
    setVisualEditMode(!visualEditMode);
  }, [visualEditMode, setVisualEditMode]);

  const handleTogglePreviewFocus = useCallback(() => {
    setPreviewFocus(!previewFocus);
  }, [previewFocus, setPreviewFocus]);

  const handleSelectPreviewViewport = useCallback(
    (viewport: PreviewViewport) => {
      setPreviewViewport(viewport);
      if (viewport !== "full") setPreviewFocus(true);
    },
    [setPreviewViewport, setPreviewFocus],
  );

  const handleSelectCustomPreset = useCallback(
    (preset: CustomPreviewPreset) => {
      setActiveCustomPresetId(preset.id);
      setPreviewViewport("custom");
      setPreviewFocus(true);
    },
    [setActiveCustomPresetId, setPreviewViewport, setPreviewFocus],
  );

  const handleApplyCustomPreset = useCallback(
    (preset: CustomPreviewPreset) => {
      handleSelectCustomPreset(preset);
    },
    [handleSelectCustomPreset],
  );

  const handleCyclePreviewViewport = useCallback(() => {
    const next = cyclePreviewViewport(previewViewport);
    handleSelectPreviewViewport(next);
  }, [previewViewport, handleSelectPreviewViewport]);

  const handleSetViewportFull = useCallback(() => {
    setPreviewViewport("full");
  }, [setPreviewViewport]);

  const handleExitPreviewFocus = useCallback(() => {
    setPreviewFocus(false);
  }, [setPreviewFocus]);

  const handleToggleCode = useCallback(() => {
    if (previewFocus) return;
    setCodeVisible(!codeVisible);
  }, [codeVisible, previewFocus, setCodeVisible]);

  useStudioShortcuts({
    enabled: files.length > 0,
    shortcutsOpen,
    viewportMenuOpen,
    previewViewport,
    previewFocus,
    onSelectViewport: handleSelectPreviewViewport,
    onCycleViewport: handleCyclePreviewViewport,
    onTogglePreviewFocus: handleTogglePreviewFocus,
    onToggleCode: handleToggleCode,
    onOpenHelp: () => setShortcutsOpen(true),
    onCloseHelp: () => setShortcutsOpen(false),
    onCloseViewportMenu: () => setViewportMenuOpen(false),
    onSetViewportFull: handleSetViewportFull,
    onExitPreviewFocus: handleExitPreviewFocus,
  });

  return (
    <>
    <StudioLayout
      showCode={codeVisible}
      previewFocus={previewFocus}
      toolbar={
        <StudioToolbar
          projectId={projectId}
          projectName={project?.name ?? "Chargement…"}
          statusMessage={statusMessage}
          isBusy={isBusy}
          qualityMode={qualityMode}
          onQualityModeChange={setQualityMode}
          onGenerate={() =>
            void generate({
              quality_mode: qualityMode,
              style_override: styleOverrideRef.current,
            })
          }
          onRefreshPreview={() => void refreshPreview()}
          hasFiles={files.length > 0}
          visualEditMode={visualEditMode}
          onToggleVisualEdit={handleToggleVisualEdit}
          codeVisible={codeVisible}
          onToggleCode={handleToggleCode}
          previewFocus={previewFocus}
          onTogglePreviewFocus={handleTogglePreviewFocus}
          previewViewport={previewViewport}
          viewportMenuOpen={viewportMenuOpen}
          customPresets={customPresets}
          activeCustomPresetId={activeCustomPresetId}
          onSelectPreviewViewport={handleSelectPreviewViewport}
          onSelectCustomPreset={handleSelectCustomPreset}
          onOpenCustomViewportModal={() => setCustomViewportOpen(true)}
          onViewportMenuOpenChange={setViewportMenuOpen}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenPublish={() => setPublishOpen(true)}
          onAuditQuality={() => void auditQuality()}
          committeeReviewActive={committeeReviewActive}
          expertScores={expertScores}
        />
      }
      fileTree={
        <FileTree
          files={files}
          selectedPath={selectedPath}
          onSelect={handleSelectFile}
        />
      }
      codeView={
        <CodeView
          path={selectedPath}
          content={selectedContent}
          onChange={handleCodeChange}
          onSave={() => void handleSaveFile()}
          isSaving={isSaving}
        />
      }
      preview={
        <StudioPreviewPanel
          onNavigate={handlePreviewNavigate}
          onEditText={handleEditText}
          onEditImageRequest={(path, current) =>
            setPendingImage({ path, mode: "image", current })
          }
          onEditBgRequest={(path) =>
            setPendingImage({ path, mode: "background" })
          }
          onMoveElement={(fromPath, toPath, position) =>
            void handleMoveElement(fromPath, toPath, position)
          }
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenViewportMenu={() => setViewportMenuOpen(true)}
        />
      }
      chat={
        <BuilderChat
          messages={chatMessages}
          isBusy={isBusy}
          statusMessage={statusMessage}
          onSend={(instruction) => void edit(instruction)}
          onUploadImage={(file) => uploadProjectAsset(projectId, file)}
          committeeReviewActive={committeeReviewActive}
          expertScores={expertScores}
        />
      }
    />
    <ImageReplaceModal
      isOpen={pendingImage !== null}
      onClose={() => setPendingImage(null)}
      onConfirm={(url, alt) => void handleImageConfirm(url, alt)}
      onUpload={(file) => uploadProjectAsset(projectId, file)}
      loadLibrary={loadLibrary}
      title={
        pendingImage?.mode === "background"
          ? "Changer le fond"
          : "Remplacer l'image ou le logo"
      }
    />
    <SiteSettingsModal
      isOpen={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      projectId={projectId}
      initialSettings={project?.settings ?? null}
      initialSiteUrl={briefSiteUrl(project?.brief)}
      onSaved={() => void refetchProject()}
    />
    <PublishModal
      isOpen={publishOpen}
      onClose={() => setPublishOpen(false)}
      projectId={projectId}
      initialSubdomain={project?.subdomain ?? project?.slug ?? ""}
      initialCustomDomain={project?.custom_domain ?? ""}
    />
    <StudioShortcutsModal
      isOpen={shortcutsOpen}
      onClose={() => setShortcutsOpen(false)}
    />
    <CustomViewportModal
      isOpen={customViewportOpen}
      presets={customPresets}
      onClose={() => setCustomViewportOpen(false)}
      onApply={handleApplyCustomPreset}
      onSave={savePreset}
      onDelete={deletePreset}
    />
    </>
  );
};

const StudioPage: React.FC<StudioPageProps> = ({ params }) => {
  const resolvedParams = use(params);
  const projectId = resolvedParams.id;

  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <StudioContent projectId={projectId} />
      </Suspense>
    </AuthGuard>
  );
};

export default StudioPage;
