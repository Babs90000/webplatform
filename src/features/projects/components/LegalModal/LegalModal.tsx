"use client";

import React, { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { projectFilesKey } from "@/features/codegen/hooks/useProjectFiles";
import { ApiError, errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { Modal } from "@/shared/components/Modal";
import { toast } from "@/store/toast";
import { siteQualityApi, type LegalDetails } from "../../services/siteQualityApi";
import styles from "./LegalModal.module.css";

const EMPTY: LegalDetails = {
  name: "",
  status: "",
  siret: "",
  address: "",
  phone: "",
  email: "",
  director: "",
};

interface LegalFormProps {
  projectId: string;
  initial: LegalDetails;
  submitLabel: string;
  onClose: () => void;
}

const LegalForm: React.FC<LegalFormProps> = ({ projectId, initial, submitLabel, onClose }) => {
  const id = useId();
  const queryClient = useQueryClient();
  const [details, setDetails] = useState(initial);
  const save = useMutation({
    mutationFn: () => siteQualityApi.saveLegal(projectId, details),
    onSuccess: (files) => {
      queryClient.setQueryData(projectFilesKey(projectId), files);
      queryClient.setQueryData(["legal", projectId], { exists: true, details });
      void queryClient.invalidateQueries({ queryKey: ["publication", projectId] });
      toast.success("Vos mentions légales sont dans le site, avec un lien en bas de chaque page.");
      onClose();
    },
  });
  const wrongField = save.error instanceof ApiError ? save.error.body?.field : undefined;
  const field = (name: keyof LegalDetails, label: string, extra: object = {}): React.ReactNode => (
    <Input
      id={`${id}-${name}`}
      label={label}
      value={details[name]}
      maxLength={200}
      error={wrongField === name && save.error ? save.error.message : undefined}
      onChange={(event) => setDetails({ ...details, [name]: event.target.value })}
      {...extra}
    />
  );

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <p className={styles.intro}>
        Elles sont obligatoires pour un site professionnel. La page est écrite avec vos réponses,
        dans le style de votre site.
      </p>
      {field("name", "Nom de l'entreprise (ou votre nom)", { required: true })}
      <div className={styles.pair}>
        {field("status", "Forme juridique (facultatif)", { placeholder: "SARL, micro-entreprise…" })}
        {field("siret", "SIRET ou SIREN", { inputMode: "numeric", placeholder: "14 ou 9 chiffres" })}
      </div>
      {field("address", "Adresse postale", { required: true, autoComplete: "street-address" })}
      <div className={styles.pair}>
        {field("email", "E-mail", { type: "email", autoComplete: "email" })}
        {field("phone", "Téléphone", { type: "tel", autoComplete: "tel" })}
      </div>
      {field("director", "Responsable de la publication", {
        required: true,
        placeholder: "Prénom et nom, souvent le dirigeant",
      })}
      {!details.siret.trim() && (
        <p className={styles.optional}>
          Laissez le SIRET vide seulement si vous n&apos;en avez pas (association, particulier).
        </p>
      )}
      {save.error && !wrongField && (
        <p role="alert" className={styles.error}>
          {errorMessage(save.error, "Enregistrement impossible. Réessayez.")}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onClose}>
          Fermer
        </Button>
        <Button type="submit" isLoading={save.isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
};

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
}

export const LegalModal: React.FC<LegalModalProps> = ({ isOpen, onClose, projectId }) => {
  const { data, error, refetch } = useQuery({
    queryKey: ["legal", projectId],
    queryFn: () => siteQualityApi.legal(projectId),
    enabled: isOpen,
  });
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Mentions légales">
      {data ? (
        <LegalForm
          projectId={projectId}
          initial={{ ...EMPTY, ...data.details }}
          submitLabel={data.exists ? "Mettre à jour" : "Ajouter au site"}
          onClose={onClose}
        />
      ) : error ? (
        <p role="alert" className={styles.error}>
          {errorMessage(error, "Informations indisponibles.")}{" "}
          <Button size="sm" variant="secondary" onClick={() => void refetch()}>
            Réessayer
          </Button>
        </p>
      ) : (
        <LoadingPanel variant="inline" message="Chargement…" />
      )}
    </Modal>
  );
};
