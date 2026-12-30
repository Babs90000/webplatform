"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { getProjectEditorPath } from "@/lib/projectRoutes";
import { ErrorMessage } from "@/shared/components/ErrorMessage";
import { Icon } from "@/shared/components/Icon";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { useProjectFiles } from "../../hooks/useProjectFiles";
import { pageName } from "../../lib/pageNames";
import { findSitePage, listSitePages } from "../../lib/previewDocument";
import { SitePreviewFrame } from "../SitePreviewFrame";
import styles from "./CodegenPreview.module.css";

interface CodegenPreviewProps {
  projectId: string;
}

/** Site en plein écran, dans son propre onglet. */
export const CodegenPreview: React.FC<CodegenPreviewProps> = ({ projectId }) => {
  const { data: files = [], isLoading, error, refetch } = useProjectFiles(projectId);
  const [page, setPage] = useState("index.html");
  const pages = listSitePages(files);
  const current = findSitePage(files, page)?.path ?? pages[0];

  return (
    <div className={styles.root}>
      <header className={styles.toolbar}>
        <Link href={getProjectEditorPath(projectId)} className={styles.backLink}>
          <Icon icon={ArrowLeft} size="sm" />
          Retour au studio
        </Link>
        {current && (
          <select
            className={styles.pageSelect}
            value={current}
            onChange={(event) => setPage(event.target.value)}
            aria-label="Page affichée"
          >
            {pages.map((path) => (
              <option key={path} value={path}>
                {pageName(path)}
              </option>
            ))}
          </select>
        )}
      </header>

      <div className={styles.content}>
        {isLoading && <LoadingPanel variant="preview" message="Chargement de l'aperçu…" />}
        {error && !isLoading && (
          <ErrorMessage
            title="Aperçu indisponible"
            message={errorMessage(error, "Le site n'a pas pu être chargé.")}
            onRetry={() => void refetch()}
          />
        )}
        {!isLoading && !error && !current && (
          <p className={styles.empty}>
            Ce site n&apos;a pas encore de page. Lancez sa génération depuis le studio.
          </p>
        )}
        {current && (
          <SitePreviewFrame
            files={files}
            page={current}
            title="Aperçu du site en plein écran"
            className={styles.frame}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
};
