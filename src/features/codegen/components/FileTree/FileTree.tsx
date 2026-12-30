import React, { memo, useMemo } from "react";
import { isPlatformFile, pageName } from "../../lib/pageNames";
import { isHtmlPath } from "../../lib/previewDocument";
import type { ProjectFile } from "../../services/codegenApi";
import styles from "./FileTree.module.css";

interface FileTreeProps {
  files: ProjectFile[];
  /** Fichiers modifiés mais pas enregistrés. */
  dirtyPaths: string[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
}

const iconOf = (path: string): string => {
  if (isHtmlPath(path)) return "📄";
  if (path.endsWith(".css")) return "🎨";
  if (path.endsWith(".js")) return "⚡";
  return "📁";
};

export const FileTree: React.FC<FileTreeProps> = memo(
  ({ files, dirtyPaths, selectedPath, onSelect }) => {
    const visible = useMemo(
      () =>
        files
          .filter((file) => !isPlatformFile(file.path))
          .sort((a, b) => a.path.localeCompare(b.path)),
      [files],
    );

    return (
      <div className={styles.container}>
        <div className={styles.header}>Fichiers</div>
        <ul className={styles.list}>
          {visible.length === 0 ? (
            <li className={styles.empty}>Aucun fichier : lancez la génération</li>
          ) : (
            visible.map(({ path }) => (
              <li key={path}>
                <button
                  type="button"
                  className={`${styles.item} ${selectedPath === path ? styles.itemActive : ""}`}
                  onClick={() => onSelect(path)}
                  title={isHtmlPath(path) ? `Page « ${pageName(path)} »` : path}
                >
                  <span className={styles.icon} aria-hidden="true">
                    {iconOf(path)}
                  </span>
                  <span className={styles.name}>{path}</span>
                  {dirtyPaths.includes(path) && (
                    <span className={styles.dirty} title="Non enregistré">
                      ●
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    );
  },
);

FileTree.displayName = "FileTree";
