"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CircleHelp, MoreHorizontal } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { AI_ASSISTANT_NAME } from "@/lib/branding";
import { downloadBlob, fileSlug } from "@/lib/download";
import { Button } from "@/shared/components/Button";
import { Icon } from "@/shared/components/Icon";
import { LoadingDots } from "@/shared/components/LoadingDots";
import { toast } from "@/store/toast";
import type { CustomPreviewPreset } from "../../lib/customPreviewPresets";
import type { PreviewViewport } from "../../lib/previewViewport";
import { fetchSiteZip } from "../../services/codegenApi";
import type { StudioJob } from "../../store/studioStore";
import { jobView } from "../JobStatusBar";
import { PreviewViewportMenu } from "../PreviewViewportMenu";
import styles from "./StudioToolbar.module.css";

interface StudioToolbarProps {
  projectId: string;
  projectName: string;
  job: StudioJob | null;
  /** Résultat du dernier travail. */
  statusMessage: string;
  hasFiles: boolean;
  isPublished: boolean;
  unreadMessages: number;
  visualEditMode: boolean;
  codeVisible: boolean;
  previewFocus: boolean;
  previewViewport: PreviewViewport;
  viewportMenuOpen: boolean;
  customPresets: CustomPreviewPreset[];
  activeCustomPresetId: string | null;
  onToggleVisualEdit: () => void;
  onToggleCode: () => void;
  onTogglePreviewFocus: () => void;
  onSelectPreviewViewport: (viewport: PreviewViewport) => void;
  onSelectCustomPreset: (preset: CustomPreviewPreset) => void;
  onOpenCustomViewportModal: () => void;
  onViewportMenuOpenChange: (open: boolean) => void;
  onRefreshPreview: () => void;
  onAudit: () => void;
  onOpenGenerate: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenPublish: () => void;
  onOpenLegal: () => void;
  onOpenAnnouncement: () => void;
  onOpenContacts: () => void;
  onOpenReplaceText: () => void;
  onOpenVisibility: () => void;
}

const downloadZip = async (projectId: string, projectName: string): Promise<void> => {
  try {
    downloadBlob(await fetchSiteZip(projectId), `${fileSlug(projectName)}.zip`);
  } catch (err) {
    toast.error(errorMessage(err, "Téléchargement impossible. Réessayez."));
  }
};

interface MenuAction {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
}

interface MenuGroup {
  title: string;
  actions: MenuAction[];
}

/** Actions moins fréquentes, dans un menu. */
const MoreMenu: React.FC<{ groups: MenuGroup[] }> = ({ groups }) => {
  const buttonRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<React.CSSProperties | null>(null);
  const close = useCallback(() => setPosition(null), []);

  const toggle = (): void => {
    const box = buttonRef.current?.getBoundingClientRect();
    if (position || !box) return close();
    const top = box.bottom + 6;
    setPosition({
      top,
      left: Math.max(8, box.right - 240),
      // Un écran bas fait défiler le menu au lieu de le couper.
      maxHeight: window.innerHeight - top - 8,
    });
  };

  const moveFocus = (event: React.KeyboardEvent): void => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])];
    const current = items.indexOf(document.activeElement as HTMLElement);
    const targets: Record<string, number> = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current <= 0 ? items.length : current) - 1,
      Home: 0,
      End: items.length - 1,
    };
    if (event.key === "Tab") return close();
    if (!(event.key in targets)) return;
    event.preventDefault();
    items[targets[event.key]]?.focus();
  };

  useEffect(() => {
    if (!position) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    const onPointer = (event: MouseEvent): void => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) close();
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        buttonRef.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    // Un clic dans l'aperçu isolé ne remonte pas jusqu'ici : il fait perdre le focus.
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [position, close]);

  return (
    <div ref={buttonRef}>
      <Button
        variant="secondary"
        size="sm"
        onClick={toggle}
        ariaLabel="Plus d'actions"
        aria-haspopup="menu"
        aria-expanded={position !== null}
      >
        <Icon icon={MoreHorizontal} size="sm" />
      </Button>
      {position &&
        createPortal(
          <div
            ref={menuRef}
            className={styles.moreMenu}
            style={position}
            role="menu"
            aria-label="Plus d'actions"
            onKeyDown={moveFocus}
          >
            {groups.map(({ title, actions }) => (
              <div key={title} role="group" aria-label={title} className={styles.moreGroup}>
                <span className={styles.moreTitle} aria-hidden="true">
                  {title}
                </span>
                {actions.map(({ label, onSelect, disabled }) => (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    className={styles.moreItem}
                    disabled={disabled}
                    onClick={() => {
                      close();
                      onSelect();
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
};

export const StudioToolbar: React.FC<StudioToolbarProps> = ({
  projectId,
  projectName,
  job,
  statusMessage,
  hasFiles,
  isPublished,
  unreadMessages,
  visualEditMode,
  codeVisible,
  previewFocus,
  previewViewport,
  viewportMenuOpen,
  customPresets,
  activeCustomPresetId,
  onToggleVisualEdit,
  onToggleCode,
  onTogglePreviewFocus,
  onSelectPreviewViewport,
  onSelectCustomPreset,
  onOpenCustomViewportModal,
  onViewportMenuOpenChange,
  onRefreshPreview,
  onAudit,
  onOpenGenerate,
  onOpenHistory,
  onOpenSettings,
  onOpenShortcuts,
  onOpenPublish,
  onOpenLegal,
  onOpenAnnouncement,
  onOpenContacts,
  onOpenReplaceText,
  onOpenVisibility,
}) => {
  const router = useRouter();
  const isBusy = job !== null;
  const status = job ? jobView(job).message : statusMessage;

  const moreActions: MenuGroup[] = [
    {
      title: "Contenu",
      actions: [
        { label: "Remplacer un texte partout", onSelect: onOpenReplaceText, disabled: isBusy },
        { label: "Changer téléphone ou e-mail", onSelect: onOpenContacts, disabled: isBusy },
        { label: "Afficher une annonce", onSelect: onOpenAnnouncement },
        { label: "Mentions légales", onSelect: onOpenLegal, disabled: isBusy },
      ],
    },
    {
      title: "Site",
      actions: [
        { label: "Visites du site", onSelect: () => router.push(`/projects/${projectId}/stats`) },
        { label: "Référencement Google", onSelect: onOpenVisibility },
        { label: "Paramètres du site", onSelect: onOpenSettings },
        { label: "Télécharger le site (ZIP)", onSelect: () => void downloadZip(projectId, projectName) },
      ],
    },
    {
      title: "Assistant",
      actions: [
        { label: "Faire relire par six experts", onSelect: onAudit, disabled: isBusy },
        { label: "Régénérer tout le site", onSelect: onOpenGenerate, disabled: isBusy },
      ],
    },
    {
      title: "Affichage",
      actions: [
        {
          label: "Aperçu en plein écran",
          onSelect: () => window.open(`/projects/${projectId}/preview`, "_blank", "noopener"),
        },
        { label: "Actualiser l'aperçu", onSelect: onRefreshPreview },
        {
          label: codeVisible ? "Masquer le code" : "Afficher le code",
          onSelect: onToggleCode,
          disabled: previewFocus,
        },
      ],
    },
  ];

  return (
    <header className={styles.toolbar}>
      <div className={styles.left}>
        <Link href="/dashboard" className={styles.back} aria-label="Retour au tableau de bord">
          <Icon icon={ArrowLeft} size="sm" />
        </Link>
        <div className={styles.projectInfo}>
          <span className={styles.projectName}>{projectName}</span>
          <span className={`${styles.statusRow} ${isBusy ? styles.statusActive : ""}`}>
            {isBusy && <LoadingDots size="sm" label={status} />}
            <span className={styles.status}>{status || "Studio prêt"}</span>
          </span>
        </div>
      </div>

      <div className={styles.right}>
        <Button
          variant="ghost"
          size="sm"
          onClick={onOpenShortcuts}
          className={styles.hidePhone}
          ariaLabel="Guide du studio et raccourcis (?)"
          title="Guide du studio (?)"
        >
          <Icon icon={CircleHelp} size="sm" />
        </Button>
        {hasFiles && (
          <>
            <PreviewViewportMenu
              value={previewViewport}
              onChange={onSelectPreviewViewport}
              customPresets={customPresets}
              activeCustomPresetId={activeCustomPresetId}
              onSelectCustomPreset={onSelectCustomPreset}
              onOpenCustomModal={onOpenCustomViewportModal}
              open={viewportMenuOpen}
              onOpenChange={onViewportMenuOpenChange}
            />
            <Button
              variant={previewFocus ? "primary" : "secondary"}
              size="sm"
              onClick={onTogglePreviewFocus}
              title="Aperçu seul (F)"
              className={styles.hideNarrow}
            >
              {previewFocus ? "Quitter l'aperçu seul" : "Aperçu seul"}
            </Button>
            <Button
              variant={visualEditMode ? "primary" : "secondary"}
              size="sm"
              onClick={onToggleVisualEdit}
              disabled={isBusy}
              title={isBusy ? "Possible à la fin du travail en cours" : undefined}
            >
              {visualEditMode ? "Terminer l'édition" : "Édition visuelle"}
            </Button>
            <Button variant="secondary" size="sm" onClick={onOpenHistory}>
              Historique
            </Button>
            <Link
              href={`/projects/${projectId}/messages`}
              className={styles.messages}
              aria-label={
                unreadMessages > 0 ? `Messages, ${unreadMessages} non lus` : "Messages reçus"
              }
            >
              Messages
              {unreadMessages > 0 && <span className={styles.badge}>{unreadMessages}</span>}
            </Link>
            <MoreMenu groups={moreActions} />
            <Button variant="cta" size="sm" onClick={onOpenPublish}>
              {isPublished ? "Publication" : "Publier"}
            </Button>
          </>
        )}
        {!hasFiles && (
          <Button size="sm" onClick={onOpenGenerate} disabled={isBusy}>
            Générer avec {AI_ASSISTANT_NAME}
          </Button>
        )}
      </div>
    </header>
  );
};
