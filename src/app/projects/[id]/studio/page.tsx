"use client";

import React, { Suspense, use, useCallback, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { BuilderChat } from "@/features/codegen/components/BuilderChat";
import { CodeView } from "@/features/codegen/components/CodeView";
import { CustomViewportModal } from "@/features/codegen/components/CustomViewportModal";
import { FileTree } from "@/features/codegen/components/FileTree";
import { GenerateModal } from "@/features/codegen/components/GenerateModal";
import { HistoryModal } from "@/features/codegen/components/HistoryModal";
import { ImageReplaceModal } from "@/features/codegen/components/ImageReplaceModal";
import type { PreviewEditRequest } from "@/features/codegen/components/SitePreviewFrame";
import { SiteSettingsModal } from "@/features/codegen/components/SiteSettingsModal";
import { StudioLayout } from "@/features/codegen/components/StudioLayout";
import { StudioPreviewPanel } from "@/features/codegen/components/StudioPreviewPanel";
import { StudioShortcutsModal } from "@/features/codegen/components/StudioShortcutsModal";
import { StudioToolbar } from "@/features/codegen/components/StudioToolbar";
import { useAutoGenerate } from "@/features/codegen/hooks/useAutoGenerate";
import { useCustomPreviewPresets } from "@/features/codegen/hooks/useCustomPreviewPresets";
import { useManualEdits } from "@/features/codegen/hooks/useManualEdits";
import { useProjectFiles } from "@/features/codegen/hooks/useProjectFiles";
import { useRestoreVersion } from "@/features/codegen/hooks/useRestoreVersion";
import { useSiteJobs } from "@/features/codegen/hooks/useSiteJobs";
import { useStudioShortcuts } from "@/features/codegen/hooks/useStudioShortcuts";
import { chosenStyle } from "@/features/codegen/lib/chosenStyle";
import type { CustomPreviewPreset } from "@/features/codegen/lib/customPreviewPresets";
import {
  cyclePreviewViewport,
  type PreviewViewport,
} from "@/features/codegen/lib/previewViewport";
import { briefSiteUrl } from "@/features/codegen/lib/siteReimport";
import {
  listProjectAssets,
  uploadProjectAsset,
  type QualityMode,
} from "@/features/codegen/services/codegenApi";
import { useStudioStore, type ChatMessage } from "@/features/codegen/store/studioStore";
import { useUnreadMessages } from "@/features/messages/hooks/useMessages";
import { AnnouncementModal } from "@/features/projects/components/AnnouncementModal";
import { ContactsModal } from "@/features/projects/components/ContactsModal";
import { LegalModal } from "@/features/projects/components/LegalModal";
import { PublishModal } from "@/features/projects/components/PublishModal";
import { ReplaceTextModal } from "@/features/projects/components/ReplaceTextModal";
import { VisibilityModal } from "@/features/projects/components/VisibilityModal";
import { useProject } from "@/features/projects/hooks/useProjects";
import { errorMessage } from "@/lib/api";
import { AuthGuard } from "@/shared/components/AuthGuard";
import { ErrorMessage } from "@/shared/components/ErrorMessage";

type Dialog =
  | "generate"
  | "history"
  | "settings"
  | "publish"
  | "shortcuts"
  | "viewport"
  | "legal"
  | "announcement"
  | "contacts"
  | "replaceText"
  | "visibility";

const StudioContent: React.FC<{ projectId: string }> = ({ projectId }) => {
  const { data: project, refetch: refetchProject } = useProject(projectId);
  const siteFiles = useProjectFiles(projectId);
  const { data: unread } = useUnreadMessages();
  const jobs = useSiteJobs(projectId);
  const { editVisually, saveCode, undo, canUndo, isSaving } = useManualEdits(projectId);
  const restore = useRestoreVersion(projectId);
  const { presets: customPresets, savePreset, deletePreset } = useCustomPreviewPresets();

  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [qualityMode, setQualityMode] = useState<QualityMode>("fast");
  const [pendingImage, setPendingImage] = useState<PreviewEditRequest | null>(null);
  const loadLibrary = useCallback(() => listProjectAssets(projectId), [projectId]);
  const uploadImage = useCallback((file: File) => uploadProjectAsset(projectId, file), [projectId]);
  const closeDialog = (): void => setDialog(null);

  const studio = useStudioStore(
    useShallow((state) => ({
      files: state.files,
      drafts: state.drafts,
      selectedPath: state.selectedPath,
      job: state.job,
      queue: state.queue,
      chatMessages: state.chatMessages,
      statusMessage: state.statusMessage,
      expertScores: state.expertScores,
      visualEditMode: state.visualEditMode,
      codeVisible: state.codeVisible,
      previewFocus: state.previewFocus,
      previewViewport: state.previewViewport,
      viewportMenuOpen: state.viewportMenuOpen,
      activeCustomPresetId: state.activeCustomPresetId,
      setFiles: state.setFiles,
      setDraft: state.setDraft,
      selectPath: state.selectPath,
      reloadPreview: state.reloadPreview,
      removeFromQueue: state.removeFromQueue,
      setVisualEditMode: state.setVisualEditMode,
      setCodeVisible: state.setCodeVisible,
      setPreviewFocus: state.setPreviewFocus,
      setPreviewViewport: state.setPreviewViewport,
      setActiveCustomPresetId: state.setActiveCustomPresetId,
      setViewportMenuOpen: state.setViewportMenuOpen,
    })),
  );
  const { files, drafts, selectedPath, job, setFiles } = studio;
  const hasSite = files.length > 0;
  const savedContent = files.find((file) => file.path === selectedPath)?.content ?? "";
  const draft = selectedPath ? drafts[selectedPath] : undefined;

  useEffect(() => {
    if (siteFiles.data) setFiles(siteFiles.data);
  }, [siteFiles.data, setFiles]);

  // Un code saisi mais pas enregistré serait perdu en fermant l'onglet.
  const hasDrafts = Object.keys(drafts).length > 0;
  useEffect(() => {
    if (!hasDrafts) return;
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDrafts]);

  const generate = (): void =>
    void jobs.generate({ quality_mode: qualityMode, style_override: chosenStyle(projectId) });

  useAutoGenerate(projectId, siteFiles.data && siteFiles.data.length > 0, generate);

  const retry = ({ retry: work }: ChatMessage): void => {
    if (work === "generate") generate();
    else if (work === "audit") void jobs.audit();
    else if (work) void jobs.edit({ text: work.text, image: work.image });
  };

  const showViewport = (viewport: PreviewViewport): void => {
    studio.setPreviewViewport(viewport);
    if (viewport !== "full") studio.setPreviewFocus(true);
  };
  const showCustomPreset = (preset: CustomPreviewPreset): void => {
    studio.setActiveCustomPresetId(preset.id);
    showViewport("custom");
  };
  const togglePreviewFocus = (): void => studio.setPreviewFocus(!studio.previewFocus);
  const toggleCode = (): void => {
    if (!studio.previewFocus) studio.setCodeVisible(!studio.codeVisible);
  };

  useStudioShortcuts({
    enabled: hasSite,
    shortcutsOpen: dialog === "shortcuts",
    viewportMenuOpen: studio.viewportMenuOpen,
    previewViewport: studio.previewViewport,
    previewFocus: studio.previewFocus,
    onSelectViewport: showViewport,
    onCycleViewport: () => showViewport(cyclePreviewViewport(studio.previewViewport)),
    onTogglePreviewFocus: togglePreviewFocus,
    onToggleCode: toggleCode,
    onOpenHelp: () => setDialog("shortcuts"),
    onCloseHelp: closeDialog,
    onCloseViewportMenu: () => studio.setViewportMenuOpen(false),
    onSetViewportFull: () => studio.setPreviewViewport("full"),
    onExitPreviewFocus: () => studio.setPreviewFocus(false),
  });

  if (siteFiles.error && !siteFiles.data) {
    return (
      <ErrorMessage
        title="Site indisponible"
        message={errorMessage(siteFiles.error, "Le site n'a pas pu être chargé.")}
        onRetry={() => void siteFiles.refetch()}
      />
    );
  }

  return (
    <>
      <StudioLayout
        showCode={studio.codeVisible}
        previewFocus={studio.previewFocus}
        toolbar={
          <StudioToolbar
            projectId={projectId}
            projectName={project?.name ?? "Chargement…"}
            job={job}
            statusMessage={studio.statusMessage}
            hasFiles={hasSite}
            isPublished={project?.status === "published"}
            unreadMessages={unread?.projects[projectId] ?? 0}
            visualEditMode={studio.visualEditMode}
            codeVisible={studio.codeVisible}
            previewFocus={studio.previewFocus}
            previewViewport={studio.previewViewport}
            viewportMenuOpen={studio.viewportMenuOpen}
            customPresets={customPresets}
            activeCustomPresetId={studio.activeCustomPresetId}
            onToggleVisualEdit={() => studio.setVisualEditMode(!studio.visualEditMode)}
            onToggleCode={toggleCode}
            onTogglePreviewFocus={togglePreviewFocus}
            onSelectPreviewViewport={showViewport}
            onSelectCustomPreset={showCustomPreset}
            onOpenCustomViewportModal={() => setDialog("viewport")}
            onViewportMenuOpenChange={studio.setViewportMenuOpen}
            onRefreshPreview={studio.reloadPreview}
            onAudit={() => void jobs.audit()}
            onOpenGenerate={() => setDialog("generate")}
            onOpenHistory={() => setDialog("history")}
            onOpenSettings={() => setDialog("settings")}
            onOpenShortcuts={() => setDialog("shortcuts")}
            onOpenPublish={() => setDialog("publish")}
            onOpenLegal={() => setDialog("legal")}
            onOpenAnnouncement={() => setDialog("announcement")}
            onOpenContacts={() => setDialog("contacts")}
            onOpenReplaceText={() => setDialog("replaceText")}
            onOpenVisibility={() => setDialog("visibility")}
          />
        }
        fileTree={
          <FileTree
            files={files}
            dirtyPaths={Object.keys(drafts)}
            selectedPath={selectedPath}
            onSelect={(path) => {
              studio.selectPath(path);
              studio.setCodeVisible(true);
            }}
          />
        }
        codeView={
          <CodeView
            path={selectedPath}
            content={draft ?? savedContent}
            isDirty={draft !== undefined}
            readOnly={job !== null}
            isSaving={isSaving}
            onChange={(content) => selectedPath && studio.setDraft(selectedPath, content)}
            onSave={() => selectedPath && void saveCode(selectedPath)}
          />
        }
        preview={
          <StudioPreviewPanel
            canUndo={canUndo && !job}
            onUndo={() => void undo()}
            onCancelJob={() => void jobs.cancel()}
            onEdit={editVisually}
            onEditRequest={setPendingImage}
            onFixError={(path, message) =>
              void jobs.edit({
                text: `La page ${path} affiche une erreur JavaScript : « ${message} ». Trouve sa cause dans les scripts du site et corrige-la, sans changer l'apparence.`,
              })
            }
            onOpenShortcuts={() => setDialog("shortcuts")}
            onOpenViewportMenu={() => studio.setViewportMenuOpen(true)}
          />
        }
        chat={
          <BuilderChat
            messages={studio.chatMessages}
            queue={studio.queue}
            job={job}
            hasSite={hasSite}
            expertScores={studio.expertScores}
            onSend={(request) => void jobs.edit(request)}
            onRemoveQueued={studio.removeFromQueue}
            onSendQueue={jobs.sendNext}
            onRetry={retry}
            onUndo={({ undo: versionId }) => versionId && restore.mutate(versionId)}
            onUploadImage={uploadImage}
          />
        }
      />
      <GenerateModal
        isOpen={dialog === "generate"}
        onClose={closeDialog}
        hasSite={hasSite}
        qualityMode={qualityMode}
        onQualityModeChange={setQualityMode}
        onConfirm={generate}
      />
      <HistoryModal
        isOpen={dialog === "history"}
        onClose={closeDialog}
        projectId={projectId}
        isBusy={job !== null}
      />
      <ImageReplaceModal
        isOpen={pendingImage !== null}
        onClose={() => setPendingImage(null)}
        onConfirm={(url, alt) => {
          if (pendingImage) {
            editVisually({ kind: pendingImage.target, path: pendingImage.path, value: url, alt });
          }
          setPendingImage(null);
        }}
        onUpload={uploadImage}
        loadLibrary={loadLibrary}
        title={
          pendingImage?.target === "background" ? "Changer le fond" : "Remplacer l'image ou le logo"
        }
      />
      <SiteSettingsModal
        isOpen={dialog === "settings"}
        onClose={closeDialog}
        projectId={projectId}
        initialSettings={project?.settings ?? null}
        initialSiteUrl={briefSiteUrl(project?.brief)}
        onSaved={() => void refetchProject()}
      />
      <PublishModal
        isOpen={dialog === "publish"}
        onClose={closeDialog}
        projectId={projectId}
        unsavedFiles={Object.keys(drafts).length}
        onFix={(instruction) => {
          closeDialog();
          void jobs.edit({ text: instruction });
        }}
        onOpenLegal={() => setDialog("legal")}
      />
      <AnnouncementModal
        isOpen={dialog === "announcement"}
        onClose={closeDialog}
        projectId={projectId}
        isPublished={project?.status === "published"}
      />
      <ContactsModal isOpen={dialog === "contacts"} onClose={closeDialog} projectId={projectId} />
      <ReplaceTextModal
        isOpen={dialog === "replaceText"}
        onClose={closeDialog}
        projectId={projectId}
      />
      <VisibilityModal
        isOpen={dialog === "visibility"}
        onClose={closeDialog}
        projectId={projectId}
      />
      <LegalModal isOpen={dialog === "legal"} onClose={closeDialog} projectId={projectId} />
      <StudioShortcutsModal isOpen={dialog === "shortcuts"} onClose={closeDialog} />
      <CustomViewportModal
        isOpen={dialog === "viewport"}
        presets={customPresets}
        onClose={closeDialog}
        onApply={showCustomPreset}
        onSave={savePreset}
        onDelete={deletePreset}
      />
    </>
  );
};

interface StudioPageProps {
  params: Promise<{ id: string }>;
}

const StudioPage: React.FC<StudioPageProps> = ({ params }) => {
  const { id } = use(params);
  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <StudioContent key={id} projectId={id} />
      </Suspense>
    </AuthGuard>
  );
};

export default StudioPage;
