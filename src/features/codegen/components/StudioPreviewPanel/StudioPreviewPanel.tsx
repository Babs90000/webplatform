"use client";

import React, { memo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useCustomPreviewPresets } from "../../hooks/useCustomPreviewPresets";
import type { VisualEdit } from "../../lib/visualEditor";
import { useStudioStore } from "../../store/studioStore";
import { LivePreview } from "../LivePreview";
import type { PreviewEditRequest } from "../SitePreviewFrame";

interface StudioPreviewPanelProps {
  canUndo: boolean;
  onUndo: () => void;
  onCancelJob: () => void;
  onEdit: (edit: VisualEdit) => boolean;
  onEditRequest: (request: PreviewEditRequest) => void;
  onFixError: (page: string, message: string) => void;
  onOpenShortcuts?: () => void;
  onOpenViewportMenu?: () => void;
}

const StudioPreviewPanelComponent: React.FC<StudioPreviewPanelProps> = (props) => {
  const { presets } = useCustomPreviewPresets();
  const state = useStudioStore(
    useShallow((store) => ({
      files: store.files,
      page: store.previewPage,
      reloadKey: store.previewReload,
      job: store.job,
      expertScores: store.expertScores,
      editable: store.visualEditMode,
      previewViewport: store.previewViewport,
      previewZoom: store.previewZoom,
      onPreviewZoomChange: store.setPreviewZoom,
      onPageChange: store.setPreviewPage,
    })),
  );
  const presetId = useStudioStore((store) => store.activeCustomPresetId);

  return (
    <LivePreview
      {...state}
      {...props}
      customPreset={presets.find((preset) => preset.id === presetId) ?? null}
    />
  );
};

export const StudioPreviewPanel = memo(StudioPreviewPanelComponent);
