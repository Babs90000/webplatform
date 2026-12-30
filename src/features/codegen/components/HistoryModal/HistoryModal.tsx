"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/shared/components/Button";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { Modal } from "@/shared/components/Modal";
import { errorMessage } from "@/lib/api";
import { useRestoreVersion, versionsKey } from "../../hooks/useRestoreVersion";
import { versionsApi, type VersionKind } from "../../services/versionsApi";
import styles from "./HistoryModal.module.css";

const KIND_LABELS: Record<VersionKind, string> = {
  generation: "Génération",
  edition: "Demande",
  audit: "Relecture",
  manuel: "Retouche",
  restauration: "Retour en arrière",
};

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  /** Un travail écrit dans le site : revenir en arrière doit attendre. */
  isBusy: boolean;
}

/** Interventions sur le site, de la plus récente à la plus ancienne. */
export const HistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  projectId,
  isBusy,
}) => {
  const [confirming, setConfirming] = useState<string | null>(null);
  const restore = useRestoreVersion(projectId);
  const {
    data: versions,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: versionsKey(projectId),
    queryFn: () => versionsApi.list(projectId),
    enabled: isOpen,
    staleTime: 0,
  });

  const close = (): void => {
    setConfirming(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title="Historique du site">
      <p className={styles.intro}>
        Chaque ligne est une intervention. Vous pouvez remettre le site comme il était juste avant.
      </p>
      {isLoading && <LoadingPanel variant="inline" message="Chargement de l'historique…" />}
      {error && (
        <div className={styles.notice} role="alert">
          {errorMessage(error, "Historique indisponible.")}{" "}
          <button type="button" className={styles.link} onClick={() => void refetch()}>
            Réessayer
          </button>
        </div>
      )}
      {versions?.length === 0 && (
        <p className={styles.notice}>
          Rien pour l&apos;instant. L&apos;historique commence à votre première modification.
        </p>
      )}
      {isBusy && (
        <p className={styles.notice}>
          Un travail est en cours sur le site. Le retour en arrière sera possible à sa fin.
        </p>
      )}
      <ul className={styles.list}>
        {versions?.map((version) => (
          <li key={version.id} className={styles.item}>
            <div className={styles.main}>
              <span className={styles.label}>{version.label || KIND_LABELS[version.kind]}</span>
              <span className={styles.meta}>
                {KIND_LABELS[version.kind]} · {formatDate(version.created_at)}
              </span>
            </div>
            {confirming === version.id ? (
              <Button
                size="sm"
                variant="danger"
                isLoading={restore.isPending}
                onClick={() => restore.mutate(version.id, { onSuccess: close })}
              >
                Confirmer
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={isBusy || restore.isPending}
                onClick={() => setConfirming(version.id)}
              >
                Revenir avant
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
};
