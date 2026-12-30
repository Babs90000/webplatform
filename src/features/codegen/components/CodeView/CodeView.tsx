"use client";

import React, { memo } from "react";
import styles from "./CodeView.module.css";

interface CodeViewProps {
  path: string | null;
  content: string;
  /** Modifié depuis le dernier enregistrement. */
  isDirty: boolean;
  /** L'IA écrit dans les fichiers : une saisie serait perdue. */
  readOnly?: boolean;
  isSaving?: boolean;
  onChange: (content: string) => void;
  onSave: () => void;
}

export const CodeView: React.FC<CodeViewProps> = memo(
  ({ path, content, isDirty, readOnly = false, isSaving = false, onChange, onSave }) => {
    if (!path) {
      return (
        <div className={styles.empty}>Sélectionnez un fichier dans l&apos;arborescence</div>
      );
    }
    const canSave = isDirty && !readOnly && !isSaving;

    return (
      <div className={styles.container}>
        <div className={styles.toolbar}>
          <span className={styles.path}>{path}</span>
          <span className={styles.actions}>
            {readOnly ? (
              <span className={styles.note}>Lecture seule pendant le travail en cours</span>
            ) : (
              isDirty && <span className={styles.note}>Non enregistré</span>
            )}
            <button type="button" className={styles.saveBtn} onClick={onSave} disabled={!canSave}>
              {isSaving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </span>
        </div>
        <textarea
          className={styles.editor}
          value={content}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
              event.preventDefault();
              if (canSave) onSave();
            }
          }}
          spellCheck={false}
          aria-label={`Éditeur ${path}`}
        />
      </div>
    );
  },
);

CodeView.displayName = "CodeView";
