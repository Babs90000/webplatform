"use client";

import React from "react";
import { Button } from "@/shared/components/Button";
import { Modal } from "@/shared/components/Modal";
import type { QualityMode } from "../../services/codegenApi";
import { QualityModeToggle } from "../QualityModeToggle";
import styles from "./GenerateModal.module.css";

interface GenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Le site existe déjà : le régénérer le remplace. */
  hasSite: boolean;
  qualityMode: QualityMode;
  onQualityModeChange: (mode: QualityMode) => void;
  onConfirm: () => void;
}

const MODE_TEXT: Record<QualityMode, string> = {
  fast: "Rapide : le site est écrit puis contrôlé automatiquement.",
  premium:
    "Premium : six experts relisent ensuite le site et le font corriger. Comptez plus de temps.",
};

export const GenerateModal: React.FC<GenerateModalProps> = ({
  isOpen,
  onClose,
  hasSite,
  qualityMode,
  onQualityModeChange,
  onConfirm,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={hasSite ? "Régénérer tout le site ?" : "Générer le site"}
  >
    <div className={styles.body}>
      {hasSite && (
        <p>
          Le site sera entièrement réécrit : vos demandes et vos retouches ne seront pas reprises.
          La version actuelle reste dans l&apos;historique. Pour changer un détail, demandez-le
          plutôt dans la conversation.
        </p>
      )}
      <QualityModeToggle value={qualityMode} onChange={onQualityModeChange} />
      <p className={styles.mode}>{MODE_TEXT[qualityMode]}</p>
    </div>
    <div className={styles.actions}>
      <Button variant="secondary" onClick={onClose}>
        Fermer
      </Button>
      <Button
        onClick={() => {
          onClose();
          onConfirm();
        }}
      >
        {hasSite ? "Tout régénérer" : "Générer"}
      </Button>
    </div>
  </Modal>
);
