"use client";

import React, { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { Modal } from "@/shared/components/Modal";
import { toast } from "@/store/toast";
import {
  siteUpdatesApi,
  type Announcement,
  type AnnouncementState,
} from "../../services/siteUpdatesApi";
import form from "../LegalModal/LegalModal.module.css";
import styles from "./AnnouncementModal.module.css";

const MAX_TEXT = 180;

const IDEAS = [
  "Fermeture pour congés du … au …",
  "Ouverture exceptionnelle dimanche de 10 h à 18 h",
  "-20 % sur toute la boutique jusqu'à samedi",
];

const longDay = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const statusOf = ({ announcement, running }: AnnouncementState, isPublished: boolean): string | null => {
  if (!announcement) return null;
  if (!running) {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    return announcement.from && announcement.from > today
      ? `Prévue à partir du ${longDay(announcement.from)}.`
      : "Terminée : les visiteurs ne la voient plus.";
  }
  if (!isPublished) return "Prête : elle s'affichera dès que le site sera en ligne.";
  return announcement.until
    ? `Affichée en ce moment, jusqu'au ${longDay(announcement.until)} compris.`
    : "Affichée en ce moment, jusqu'à ce que vous la retiriez.";
};

interface AnnouncementFormProps {
  projectId: string;
  isPublished: boolean;
  initial: AnnouncementState;
  onClose: () => void;
}

const AnnouncementForm: React.FC<AnnouncementFormProps> = ({
  projectId,
  isPublished,
  initial,
  onClose,
}) => {
  const id = useId();
  const queryClient = useQueryClient();
  const [text, setText] = useState(initial.announcement?.text ?? "");
  const [from, setFrom] = useState(initial.announcement?.from ?? "");
  const [until, setUntil] = useState(initial.announcement?.until ?? "");
  const save = useMutation({
    mutationFn: (value: Announcement) => siteUpdatesApi.saveAnnouncement(projectId, value),
    onSuccess: (state) => {
      queryClient.setQueryData(["announcement", projectId], state);
      const visibleNow = state.running && isPublished;
      toast.success(
        !state.announcement
          ? "Annonce retirée. Elle disparaît du site d'ici deux minutes."
          : visibleNow
            ? "Annonce enregistrée. Elle apparaît sur le site d'ici deux minutes."
            : `Annonce enregistrée. ${statusOf(state, isPublished)}`,
      );
      onClose();
    },
  });
  const wrongField = save.error instanceof ApiError ? save.error.body?.field : undefined;
  const errorOf = (field: string): string | undefined =>
    wrongField === field ? save.error?.message : undefined;
  const status = statusOf(initial, isPublished);

  return (
    <form
      className={form.form}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ text, from, until });
      }}
    >
      <p className={form.intro}>
        Un message en bas de toutes les pages du site en ligne, que le visiteur peut fermer. Pas
        besoin de republier.
      </p>
      {status && <p className={styles.status}>{status}</p>}
      <Input
        id={`${id}-text`}
        as="textarea"
        label="Votre annonce"
        value={text}
        maxLength={MAX_TEXT}
        required
        error={errorOf("text")}
        onChange={(event) => setText(event.target.value)}
      />
      {!text && (
        <div className={styles.ideas} role="group" aria-label="Exemples d'annonces">
          {IDEAS.map((idea) => (
            <button key={idea} type="button" className={styles.idea} onClick={() => setText(idea)}>
              {idea}
            </button>
          ))}
        </div>
      )}
      <div className={form.pair}>
        <Input
          id={`${id}-from`}
          type="date"
          label="Premier jour (facultatif)"
          value={from}
          error={errorOf("from")}
          onChange={(event) => setFrom(event.target.value)}
        />
        <Input
          id={`${id}-until`}
          type="date"
          label="Dernier jour (facultatif)"
          value={until}
          min={from || undefined}
          error={errorOf("until")}
          onChange={(event) => setUntil(event.target.value)}
        />
      </div>
      {text.trim() && (
        <p className={styles.preview} aria-label="Aperçu de l'annonce">
          {text}
        </p>
      )}
      {save.error && !wrongField && (
        <p role="alert" className={form.error}>
          {errorMessage(save.error, "Enregistrement impossible. Réessayez.")}
        </p>
      )}
      <div className={form.actions}>
        {initial.announcement && (
          <Button
            variant="secondary"
            disabled={save.isPending}
            onClick={() => save.mutate({ text: "" })}
          >
            Retirer l&apos;annonce
          </Button>
        )}
        <Button type="submit" isLoading={save.isPending}>
          Enregistrer
        </Button>
      </div>
    </form>
  );
};

interface AnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  isPublished: boolean;
}

export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  isOpen,
  onClose,
  projectId,
  isPublished,
}) => {
  const { data, error, refetch } = useQuery({
    queryKey: ["announcement", projectId],
    queryFn: () => siteUpdatesApi.announcement(projectId),
    enabled: isOpen,
  });
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Annonce sur le site">
      {data ? (
        <AnnouncementForm
          projectId={projectId}
          isPublished={isPublished}
          initial={data}
          onClose={onClose}
        />
      ) : error ? (
        <p role="alert" className={form.error}>
          {errorMessage(error, "Annonce indisponible.")}{" "}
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
