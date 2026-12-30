"use client";

import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { Undo2 } from "lucide-react";
import { Icon } from "@/shared/components/Icon";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import type { CustomPreviewPreset } from "../../lib/customPreviewPresets";
import type { ReviewExpertScores } from "../../lib/creativeCommittee";
import { hasSiteNavigation } from "../../lib/navPreviewOffer";
import { pageName } from "../../lib/pageNames";
import { findSitePage, listSitePages, type PreviewFile } from "../../lib/previewDocument";
import {
  computeDeviceScale,
  isDevicePreview,
  resolveViewportConfig,
  STUDIO_SHORTCUTS_SEEN_KEY,
  type PreviewViewport,
  type PreviewZoomMode,
} from "../../lib/previewViewport";
import type { VisualEdit } from "../../lib/visualEditor";
import type { StudioJob } from "../../store/studioStore";
import { CreativeCommitteeStrip } from "../CreativeCommitteeStrip";
import { JobCancelButton, JobStatusBar, jobView } from "../JobStatusBar";
import { SitePreviewFrame, type PreviewEditRequest } from "../SitePreviewFrame";
import { markStudioShortcutsSeen } from "../StudioShortcutsModal";
import styles from "./LivePreview.module.css";

interface LivePreviewProps {
  files: PreviewFile[];
  page: string;
  reloadKey?: number;
  job?: StudioJob | null;
  expertScores?: ReviewExpertScores | null;
  editable?: boolean;
  canUndo?: boolean;
  previewViewport?: PreviewViewport;
  customPreset?: CustomPreviewPreset | null;
  previewZoom?: PreviewZoomMode;
  onUndo?: () => void;
  onCancelJob?: () => void;
  onPreviewZoomChange?: (zoom: PreviewZoomMode) => void;
  onOpenShortcuts?: () => void;
  onOpenViewportMenu?: () => void;
  onPageChange: (path: string) => void;
  onEdit?: (edit: VisualEdit) => boolean;
  onEditRequest?: (request: PreviewEditRequest) => void;
  /** Demande à l'IA de réparer un script en erreur sur une page. */
  onFixError?: (page: string, message: string) => void;
}

const LivePreviewComponent: React.FC<LivePreviewProps> = ({
  files,
  page,
  reloadKey = 0,
  job = null,
  expertScores = null,
  editable = false,
  canUndo = false,
  previewViewport = "full",
  customPreset = null,
  previewZoom = "fit",
  onUndo,
  onCancelJob,
  onPreviewZoomChange,
  onOpenShortcuts,
  onOpenViewportMenu,
  onPageChange,
  onEdit,
  onEditRequest,
  onFixError,
}) => {
  const frameWrapRef = useRef<HTMLDivElement>(null);
  const [showShortcutsHint, setShowShortcutsHint] = useState(
    () => typeof window !== "undefined" && !sessionStorage.getItem(STUDIO_SHORTCUTS_SEEN_KEY),
  );
  const [scriptError, setScriptError] = useState<{
    files: PreviewFile[];
    page: string;
    message: string;
  } | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const devicePreview = isDevicePreview(previewViewport);
  const viewportConfig = useMemo(
    () => resolveViewportConfig(previewViewport, customPreset),
    [previewViewport, customPreset],
  );
  const pages = useMemo(() => listSitePages(files), [files]);
  const currentPage = findSitePage(files, page)?.path ?? null;
  const showNavMobileHint = useMemo(
    () => previewViewport === "full" && hasSiteNavigation(files),
    [previewViewport, files],
  );

  useEffect(() => {
    const element = frameWrapRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerWidth(entry.contentRect.width);
    });
    observer.observe(element);
    setContainerWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  const dismissHint = (): void => {
    markStudioShortcutsSeen();
    setShowShortcutsHint(false);
  };

  const deviceScale =
    devicePreview && viewportConfig.width
      ? computeDeviceScale(containerWidth, viewportConfig.width, previewZoom)
      : 1;
  const scalePercent = Math.round(deviceScale * 100);
  const isDesktopFrame = viewportConfig.category === "desktop";
  const isPhoneFrame = devicePreview && viewportConfig.width < 500;
  const deviceFrameClass = isDesktopFrame
    ? styles.deviceFrameDesktop
    : isPhoneFrame
      ? ""
      : styles.deviceFrameTablet;

  const zoomBy = (delta: number): void => {
    const base = previewZoom === "fit" ? scalePercent : previewZoom;
    onPreviewZoomChange?.(Math.min(150, Math.max(25, base + delta)));
  };

  const frame = (key: string, title: string, className: string): React.ReactNode => (
    <SitePreviewFrame
      key={key}
      files={files}
      page={page}
      title={title}
      className={className}
      reloadKey={reloadKey}
      editable={editable && !job}
      onPageChange={onPageChange}
      onEdit={onEdit}
      onEditRequest={onEditRequest}
      onScriptError={(message) => setScriptError({ files, page, message })}
      testId="studio-preview-iframe"
    />
  );

  /** Oubliée dès que le site ou la page change. */
  const currentError =
    !job && scriptError?.files === files && scriptError.page === page ? scriptError : null;
  const firstWriting = job !== null && currentPage === null;
  const view = job ? jobView(job) : null;

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <span className={styles.label}>Aperçu</span>
        {pages.length > 1 && (
          <select
            className={styles.pageSelect}
            value={currentPage ?? ""}
            onChange={(event) => onPageChange(event.target.value)}
            aria-label="Page affichée"
          >
            {pages.map((path) => (
              <option key={path} value={path}>
                {pageName(path)}
              </option>
            ))}
          </select>
        )}
        {devicePreview && (
          <button
            type="button"
            className={styles.viewportBadge}
            onClick={onOpenViewportMenu}
            title="Changer la taille (menu ou 1-5)"
          >
            {viewportConfig.shortLabel}
            {scalePercent < 100 && ` @ ${scalePercent}%`}
          </button>
        )}
        {devicePreview && onPreviewZoomChange && (
          <div className={styles.zoomControls}>
            <button
              type="button"
              className={`${styles.zoomBtn} ${previewZoom === "fit" ? styles.zoomBtnActive : ""}`}
              onClick={() => onPreviewZoomChange("fit")}
              title="Ajuster au panneau"
            >
              Ajuster
            </button>
            <button
              type="button"
              className={styles.zoomBtn}
              onClick={() => zoomBy(-10)}
              aria-label="Zoom arrière"
            >
              −
            </button>
            <button
              type="button"
              className={`${styles.zoomBtn} ${previewZoom === 100 ? styles.zoomBtnActive : ""}`}
              onClick={() => onPreviewZoomChange(100)}
            >
              100%
            </button>
            <button
              type="button"
              className={styles.zoomBtn}
              onClick={() => zoomBy(10)}
              aria-label="Zoom avant"
            >
              +
            </button>
          </div>
        )}
        <div className={styles.toolbarEnd}>
          {canUndo && onUndo && (
            <button type="button" className={styles.undoBtn} onClick={onUndo}>
              <Icon icon={Undo2} size="xs" />
              Annuler la retouche
            </button>
          )}
          {currentError && currentPage && onFixError && (
            <button
              type="button"
              className={styles.errorBtn}
              onClick={() => onFixError(currentPage, currentError.message)}
              title={currentError.message}
            >
              Un script échoue sur cette page · Corriger
            </button>
          )}
          {showNavMobileHint && onOpenViewportMenu && (
            <button
              type="button"
              className={styles.navMobileHint}
              onClick={onOpenViewportMenu}
              title="Tester le menu en mode mobile ou tablette"
            >
              Menu : <kbd>2</kbd>/<kbd>3</kbd>
            </button>
          )}
          {editable && <span className={styles.editBadge}>Édition visuelle active</span>}
          {showShortcutsHint && (
            <span className={styles.shortcutsHint}>
              <button
                type="button"
                className={styles.hintOpen}
                onClick={() => {
                  dismissHint();
                  onOpenShortcuts?.();
                }}
              >
                <kbd className={styles.hintKey}>1-5</kbd> tailles ·{" "}
                <kbd className={styles.hintKey}>C</kbd> code ·{" "}
                <kbd className={styles.hintKey}>?</kbd> guide
              </button>
              <button
                type="button"
                className={styles.hintDismiss}
                onClick={dismissHint}
                aria-label="Masquer les raccourcis"
              >
                ×
              </button>
            </span>
          )}
        </div>
      </div>
      <div
        ref={frameWrapRef}
        className={`${styles.frameWrap} ${devicePreview ? styles.frameWrapDevice : ""}`}
      >
        {!job && !currentPage && (
          <div className={styles.placeholder}>L&apos;aperçu apparaîtra après la génération</div>
        )}
        {currentPage &&
          (devicePreview && viewportConfig.width ? (
            <div
              className={`${styles.deviceScaler} ${isDesktopFrame ? styles.deviceScalerDesktop : ""}`}
              style={
                {
                  "--preview-device-width": `${viewportConfig.width}px`,
                  "--preview-device-height": `${viewportConfig.height}px`,
                  "--preview-device-scale": String(deviceScale),
                } as React.CSSProperties
              }
            >
              <div className={`${styles.deviceFrame} ${deviceFrameClass}`}>
                <div className={styles.deviceChrome}>
                  <span
                    className={isPhoneFrame ? styles.deviceNotch : styles.deviceDots}
                    aria-hidden="true"
                  />
                  <span className={styles.deviceLabel}>
                    {viewportConfig.width} × {viewportConfig.height}
                  </span>
                </div>
                {frame(
                  `device-${previewViewport}`,
                  `Aperçu ${viewportConfig.label}`,
                  styles.frameDevice,
                )}
              </div>
            </div>
          ) : (
            frame("full", "Aperçu du site", styles.frame)
          ))}
        {firstWriting && view && (
          <div className={styles.overlay}>
            <LoadingPanel
              variant="preview"
              message={view.message}
              percent={view.percent}
              completedSteps={view.done}
              remainingSteps={view.pending}
              footer={
                <div className={styles.overlayFooter}>
                  {view.reviewing && (
                    <CreativeCommitteeStrip scores={expertScores} active showLabel={false} />
                  )}
                  <JobCancelButton job={job} onCancel={onCancelJob} />
                </div>
              }
            />
          </div>
        )}
      </div>
      {job && !firstWriting && <JobStatusBar job={job} onCancel={onCancelJob} />}
    </div>
  );
};

export const LivePreview = memo(LivePreviewComponent);
