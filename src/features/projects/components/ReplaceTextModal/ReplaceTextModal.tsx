"use client";

import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { projectFilesKey } from "@/features/codegen/hooks/useProjectFiles";
import { ApiError, errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { Modal } from "@/shared/components/Modal";
import { toast } from "@/store/toast";
import { siteUpdatesApi } from "../../services/siteUpdatesApi";
import form from "../LegalModal/LegalModal.module.css";
import styles from "./ReplaceTextModal.module.css";

interface ReplaceTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
}

const fieldError = (error: Error | null, field: string): string | undefined =>
  error instanceof ApiError && error.body?.field === field ? error.message : undefined;

const plural = (count: number, word: string): string => `${count} ${word}${count > 1 ? "s" : ""}`;

const ReplaceTextForm: React.FC<Omit<ReplaceTextModalProps, "isOpen">> = ({ onClose, projectId }) => {
  const id = useId();
  const queryClient = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const search = useMutation({ mutationFn: () => siteUpdatesApi.searchText(projectId, from) });
  const replace = useMutation({
    mutationFn: () => siteUpdatesApi.replaceText(projectId, { from, to }),
    onSuccess: ({ files }) => {
      queryClient.setQueryData(projectFilesKey(projectId), files);
      void queryClient.invalidateQueries({ queryKey: ["projects", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["publication", projectId] });
      toast.success("C'est remplacé partout. Publiez pour mettre le site en ligne à jour.");
      onClose();
    },
  });
  const found = search.data;
  const error = replace.error ?? search.error;
  const errorField = fieldError(error, "from") ?? fieldError(error, "to");

  return (
    <form
      className={form.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (found?.total) replace.mutate();
        else search.mutate();
      }}
    >
      <p className={form.intro}>
        Un prix, un horaire ou un nom qui revient sur plusieurs pages ? Il change partout, y compris
        dans les informations lues par Google. L&apos;historique garde la version d&apos;avant.
      </p>
      <Input
        id={`${id}-from`}
        label="Texte actuel, tel qu'il est écrit sur le site"
        value={from}
        required
        maxLength={200}
        placeholder="45 €"
        error={fieldError(error, "from")}
        onChange={(event) => {
          setFrom(event.target.value);
          // Le résultat affiché ne correspond plus au texte saisi.
          search.reset();
          replace.reset();
        }}
      />
      {found && (
        <div role="status" className={styles.result}>
          {found.total === 0 ? (
            <p>
              {found.in_scripts
                ? "Ce texte est affiché par un script du site : demandez à l'assistant de le changer."
                : "Texte introuvable. Vérifiez les majuscules et les accents, ou cherchez une partie plus courte : un mot en gras coupe la phrase."}
            </p>
          ) : (
            <>
              <p>
                Trouvé {found.total} fois sur{" "}
                {plural(found.pages, "page")} :
              </p>
              <ul className={styles.examples}>
                {found.examples.map((example) => (
                  <li key={example.text}>{example.text}</li>
                ))}
              </ul>
              {found.in_scripts && (
                <p>Un script du site l&apos;écrit aussi : vérifiez l&apos;aperçu après le remplacement.</p>
              )}
            </>
          )}
        </div>
      )}
      {found && found.total > 0 && (
        <Input
          id={`${id}-to`}
          label="Nouveau texte"
          value={to}
          required
          autoFocus
          maxLength={500}
          error={fieldError(error, "to")}
          onChange={(event) => setTo(event.target.value)}
        />
      )}
      {error && !errorField && (
        <p role="alert" className={form.error}>
          {errorMessage(error, "Demande impossible. Réessayez.")}
        </p>
      )}
      <div className={form.actions}>
        {found?.total ? (
          <Button type="submit" isLoading={replace.isPending} disabled={!to.trim()}>
            Remplacer partout
          </Button>
        ) : (
          <Button type="submit" isLoading={search.isPending} disabled={from.trim().length < 2}>
            Chercher
          </Button>
        )}
      </div>
    </form>
  );
};

/** Vidé à chaque ouverture : `Modal` ne rend son contenu qu'ouvert. */
export const ReplaceTextModal: React.FC<ReplaceTextModalProps> = ({ isOpen, onClose, projectId }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Remplacer un texte partout">
    <ReplaceTextForm onClose={onClose} projectId={projectId} />
  </Modal>
);
