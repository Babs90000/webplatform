"use client";

import React, { useEffect, useEffectEvent, useMemo, useRef } from "react";
import { toast } from "@/store/toast";
import {
  buildPreviewDocument,
  findSitePage,
  resolveSiteLink,
  type PreviewFile,
} from "../../lib/previewDocument";
import type { VisualEdit } from "../../lib/visualEditor";

export interface PreviewEditRequest {
  target: "image" | "background";
  path: string;
  current?: string;
}

interface SitePreviewFrameProps {
  files: PreviewFile[];
  page: string;
  title: string;
  className?: string;
  /** Change de valeur pour recharger la page affichée. */
  reloadKey?: number;
  editable?: boolean;
  onPageChange: (path: string) => void;
  /** Renvoie `true` si la retouche est appliquée au fichier. */
  onEdit?: (edit: VisualEdit) => boolean;
  onEditRequest?: (request: PreviewEditRequest) => void;
  /** Un script du site a échoué. */
  onScriptError?: (message: string) => void;
  testId?: string;
}

const SHORTCUT_KEYS = /^(?:[1-5mfc?]|Escape)$/i;
/** Erreurs dues à l'aperçu isolé ou à un script externe : le site publié n'est pas en cause. */
const ISOLATION_ERROR = /SecurityError|sandbox|insecure|cross-origin|^Script error/i;
const EDIT_KINDS = new Set(["text", "move", "duplicate", "remove"]);

const isVisualEdit = (value: unknown): value is VisualEdit => {
  if (typeof value !== "object" || value === null) return false;
  const { kind, path } = value as { kind?: unknown; path?: unknown };
  return typeof kind === "string" && EDIT_KINDS.has(kind) && typeof path === "string";
};

const decode = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** Lien qui sort du site : l'aperçu ne l'ouvre pas à la place du client. */
const announceExternalLink = (href: string): void => {
  const contact = /^(tel|sms|mailto):([^?]+)/i.exec(href);
  if (contact) {
    const action = contact[1].toLowerCase() === "mailto" ? "écrire à" : "joindre";
    toast.info(`Sur le site publié, ce lien permet de ${action} ${decode(contact[2])}.`);
    return;
  }
  const url = href.startsWith("//") ? `https:${href}` : href;
  if (!/^https?:/i.test(url)) return;
  toast.prompt(`Ce lien mène à ${url.replace(/^https?:\/\//, "").slice(0, 60)}.`, {
    label: "Ouvrir",
    onClick: () => window.open(url, "_blank", "noopener,noreferrer"),
  });
};

/**
 * Page du site, isolée de l'application : ses scripts n'ont pas accès à la
 * session de l'utilisateur. Garde la position de lecture quand le site change.
 */
export const SitePreviewFrame: React.FC<SitePreviewFrameProps> = ({
  files,
  page,
  title,
  className,
  reloadKey = 0,
  editable = false,
  onPageChange,
  onEdit,
  onEditRequest,
  onScriptError,
  testId,
}) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const shown = useRef({ html: "", page: "", reloadKey });
  const position = useRef<{ y: number; anchor: string }>({ y: 0, anchor: "" });
  /** La page affiche déjà la retouche qui arrive : la recharger ferait clignoter. */
  const upToDate = useRef(false);

  const html = useMemo(
    () => buildPreviewDocument(files, page, { editable }),
    [files, page, editable],
  );

  useEffect(() => {
    const frame = frameRef.current;
    const last = shown.current;
    if (!frame || (last.html === html && last.reloadKey === reloadKey)) return;
    const samePage = last.page === page;
    if (!samePage) position.current.y = 0;
    shown.current = { html, page, reloadKey };
    const skip = upToDate.current && samePage && last.reloadKey === reloadKey;
    upToDate.current = false;
    if (!skip) frame.srcdoc = html;
  }, [html, page, reloadKey]);

  const sendPosition = (): void => {
    frameRef.current?.contentWindow?.postMessage(
      { type: "wp-preview-position", ...position.current },
      "*",
    );
    position.current.anchor = "";
  };

  const followLink = (href: string): void => {
    const target = resolveSiteLink(page, href);
    if (!target) {
      announceExternalLink(href);
      return;
    }
    const destination = findSitePage(files, target.path);
    if (!destination) {
      toast.error(`La page « ${target.path} » n'existe pas dans votre site.`);
      return;
    }
    position.current.anchor = target.anchor;
    if (destination.path === findSitePage(files, page)?.path) sendPosition();
    else onPageChange(destination.path);
  };

  const onMessage = useEffectEvent((event: MessageEvent) => {
    if (event.source !== frameRef.current?.contentWindow) return;
    const data = event.data as Record<string, unknown> | null;
    if (typeof data !== "object" || data === null) return;
    switch (data.type) {
      case "wp-preview-ready":
        sendPosition();
        break;
      case "wp-preview-scroll":
        if (typeof data.y === "number") position.current.y = data.y;
        break;
      case "wp-preview-link":
        if (typeof data.href === "string") followLink(data.href);
        break;
      case "wp-preview-form":
        toast.info("Dans l'aperçu, le formulaire n'envoie rien. Il fonctionnera une fois le site publié.");
        break;
      case "wp-preview-key":
        // Après un clic dans l'aperçu, c'est lui qui reçoit les raccourcis du studio.
        if (typeof data.key === "string" && SHORTCUT_KEYS.test(data.key)) {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: data.key }));
        }
        break;
      case "wp-preview-error":
        if (typeof data.message === "string" && !ISOLATION_ERROR.test(data.message)) {
          onScriptError?.(data.message.slice(0, 300));
        }
        break;
      case "wp-edit":
        if (isVisualEdit(data.edit) && onEdit?.(data.edit) && data.edit.kind === "text") {
          upToDate.current = true;
        }
        break;
      case "wp-edit-request":
        if (
          (data.target === "image" || data.target === "background") &&
          typeof data.path === "string"
        ) {
          onEditRequest?.({
            target: data.target,
            path: data.path,
            current: typeof data.current === "string" ? data.current : undefined,
          });
        }
        break;
    }
  });

  useEffect(() => {
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <iframe
      ref={frameRef}
      title={title}
      className={className}
      data-testid={testId}
      // Sans « allow-same-origin » : c'est ce qui isole le site de la session.
      sandbox="allow-scripts allow-forms"
    />
  );
};
