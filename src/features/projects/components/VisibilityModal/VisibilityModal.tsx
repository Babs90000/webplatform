"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { Modal } from "@/shared/components/Modal";
import { visibilityApi } from "../../services/visibilityApi";
import form from "../LegalModal/LegalModal.module.css";
import { OldAddressesForm } from "./OldAddressesForm";
import { VerificationForm } from "./VerificationForm";
import styles from "./VisibilityModal.module.css";

interface VisibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
}

const VisibilitySections: React.FC<{ projectId: string }> = ({ projectId }) => {
  const { data, error, refetch } = useQuery({
    queryKey: ["visibility", projectId],
    queryFn: () => visibilityApi.get(projectId),
    // Relu à chaque ouverture : les pages du site ont pu changer.
    gcTime: 0,
  });
  if (data) {
    return (
      <div className={styles.sections}>
        <VerificationForm projectId={projectId} initial={data.verification} />
        <OldAddressesForm projectId={projectId} initial={data} />
      </div>
    );
  }
  return error ? (
    <p role="alert" className={form.error}>
      {errorMessage(error, "Informations indisponibles.")}{" "}
      <Button size="sm" variant="secondary" onClick={() => void refetch()}>
        Réessayer
      </Button>
    </p>
  ) : (
    <LoadingPanel variant="inline" message="Chargement…" />
  );
};

export const VisibilityModal: React.FC<VisibilityModalProps> = ({ isOpen, onClose, projectId }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Référencement Google" size="lg">
    <VisibilitySections projectId={projectId} />
  </Modal>
);
