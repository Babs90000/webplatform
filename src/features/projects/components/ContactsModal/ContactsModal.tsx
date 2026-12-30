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
import { siteUpdatesApi, type ContactKind } from "../../services/siteUpdatesApi";
import form from "../LegalModal/LegalModal.module.css";
import styles from "./ContactsModal.module.css";

const LABELS: Record<ContactKind, { next: string; type: string }> = {
  phone: { next: "Nouveau numéro", type: "tel" },
  email: { next: "Nouvelle adresse e-mail", type: "email" },
};

interface ContactItemProps {
  projectId: string;
  kind: ContactKind;
  value: string;
  pages: number;
}

const ContactItem: React.FC<ContactItemProps> = ({ projectId, kind, value, pages }) => {
  const id = useId();
  const queryClient = useQueryClient();
  const [next, setNext] = useState("");
  const change = useMutation({
    mutationFn: () => siteUpdatesApi.changeContact(projectId, { kind, from: value, to: next }),
    onSuccess: ({ files, messages_follow }) => {
      queryClient.setQueryData(projectFilesKey(projectId), files);
      void queryClient.invalidateQueries({ queryKey: ["contacts", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["legal", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["projects", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["publication", projectId] });
      toast.success(
        messages_follow
          ? "C'est changé partout, et les messages du formulaire arriveront à cette adresse. Publiez pour mettre le site en ligne à jour."
          : "C'est changé partout. Publiez pour mettre le site en ligne à jour.",
      );
    },
  });
  const { next: label, type } = LABELS[kind];
  const wrongField = change.error instanceof ApiError ? change.error.body?.field : undefined;

  return (
    <form
      className={styles.item}
      onSubmit={(event) => {
        event.preventDefault();
        change.mutate();
      }}
    >
      <p className={styles.current}>
        {value}{" "}
        <span className={styles.pages}>
          sur {pages} page{pages > 1 ? "s" : ""}
        </span>
      </p>
      <Input
        id={`${id}-next`}
        type={type}
        label={label}
        value={next}
        required
        maxLength={254}
        error={wrongField === "to" ? change.error?.message : undefined}
        onChange={(event) => setNext(event.target.value)}
      />
      {change.error && wrongField !== "to" && (
        <p role="alert" className={form.error}>
          {errorMessage(change.error, "Changement impossible. Réessayez.")}
        </p>
      )}
      <Button type="submit" size="sm" isLoading={change.isPending} disabled={!next.trim()}>
        Remplacer partout
      </Button>
    </form>
  );
};

interface ContactsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
}

export const ContactsModal: React.FC<ContactsModalProps> = ({ isOpen, onClose, projectId }) => {
  const { data, error, refetch } = useQuery({
    queryKey: ["contacts", projectId],
    queryFn: () => siteUpdatesApi.contacts(projectId),
    enabled: isOpen,
    // L'IA ou une retouche a pu changer le site depuis la dernière ouverture.
    staleTime: 0,
  });
  const items = data
    ? (["phone", "email"] as const).flatMap((kind) => data[kind].map((item) => ({ kind, ...item })))
    : [];
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Téléphone et e-mail">
      {data ? (
        <div className={form.form}>
          <p className={form.intro}>
            {items.length > 0
              ? "Le changement se fait dans les textes, les boutons d'appel et les informations lues par Google. L'historique garde la version d'avant."
              : "Aucun numéro ni aucune adresse e-mail sur le site. Demandez à l'assistant de les ajouter, par exemple « Mets mon numéro 04 … en haut de chaque page »."}
          </p>
          {items.map(({ kind, value, pages }) => (
            <ContactItem key={value} projectId={projectId} kind={kind} value={value} pages={pages} />
          ))}
        </div>
      ) : error ? (
        <p role="alert" className={form.error}>
          {errorMessage(error, "Coordonnées indisponibles.")}{" "}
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
