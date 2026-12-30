"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { projectsApi } from "@/features/projects/services/projectsApi";
import { errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { Modal } from "@/shared/components/Modal";
import { toast } from "@/store/toast";
import type { ProjectSettings } from "@/types";
import { SiteReimportSection } from "../SiteReimportSection";
import { mailboxSettings, PROVIDERS, savedMailbox, type Mailbox, type MailProvider } from "./mailbox";
import styles from "./SiteSettingsModal.module.css";

interface SiteSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  initialSettings?: ProjectSettings | null;
  /** Adresse du site actuel du client, lue dans le brief. */
  initialSiteUrl?: string;
  onSaved?: () => void;
}

interface MailboxFieldsProps {
  value: Mailbox;
  isLinked: boolean;
  onChange: (change: Partial<Mailbox>) => void;
}

const MailboxFields: React.FC<MailboxFieldsProps> = ({ value, isLinked, onChange }) => {
  const id = useId();
  const { steps, help } = PROVIDERS[value.provider];
  return (
    <>
      <fieldset className={styles.providers}>
        <legend>Votre boîte mail</legend>
        {(Object.keys(PROVIDERS) as MailProvider[]).map((provider) => (
          <label key={provider} className={styles.provider}>
            <input
              type="radio"
              name={`${id}-provider`}
              checked={value.provider === provider}
              onChange={() => onChange({ provider })}
            />
            {PROVIDERS[provider].label}
          </label>
        ))}
      </fieldset>
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {help && (
        <a href={help.url} target="_blank" rel="noopener noreferrer" className={styles.helpLink}>
          {help.label}
        </a>
      )}
      <Input
        id={`${id}-address`}
        type="email"
        label="Adresse de cette boîte mail"
        value={value.address}
        autoComplete="off"
        maxLength={254}
        onChange={(event) => onChange({ address: event.target.value })}
      />
      <Input
        id={`${id}-password`}
        type="password"
        label={value.provider === "other" ? "Mot de passe de la boîte mail" : "Mot de passe d'application"}
        value={value.password}
        autoComplete="new-password"
        placeholder={isLinked ? "Inchangé si vous laissez vide" : undefined}
        onChange={(event) => onChange({ password: event.target.value })}
      />
      {value.provider === "other" && (
        <>
          <div className={styles.server}>
            <Input
              id={`${id}-host`}
              label="Serveur SMTP"
              value={value.host}
              autoComplete="off"
              placeholder="ssl0.ovh.net"
              onChange={(event) => onChange({ host: event.target.value })}
            />
            <Input
              id={`${id}-port`}
              type="number"
              label="Port"
              value={value.port || ""}
              onChange={(event) => onChange({ port: Number(event.target.value) })}
            />
          </div>
          <Input
            id={`${id}-login`}
            label="Identifiant, s'il est différent de l'adresse"
            value={value.login}
            autoComplete="off"
            onChange={(event) => onChange({ login: event.target.value })}
          />
        </>
      )}
    </>
  );
};

const SiteSettingsForm: React.FC<Omit<SiteSettingsModalProps, "isOpen">> = ({
  onClose,
  projectId,
  initialSettings,
  initialSiteUrl = "",
  onSaved,
}) => {
  const id = useId();
  const saved = initialSettings ?? {};
  const isLinked = saved.smtp_configured === true;
  const receivesMail = saved.mail_ready ?? isLinked;
  const [receiver, setReceiver] = useState(saved.contact_email ?? "");
  const [mailbox, setMailbox] = useState<Mailbox | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const smtp = mailbox ? mailboxSettings(mailbox) : {};
      // Une boîte mal réglée ferait perdre les messages sans que personne ne le voie.
      if (mailbox) await projectsApi.testSmtp(projectId, smtp);
      await projectsApi.updateSettings(projectId, { contact_email: receiver.trim(), ...smtp });
    },
    onSuccess: () => {
      toast.success(
        mailbox
          ? "Boîte mail reliée. Les prochains messages arriveront par e-mail."
          : "Paramètres enregistrés.",
      );
      onSaved?.();
      onClose();
    },
  });
  const unlink = useMutation({
    mutationFn: () =>
      projectsApi.updateSettings(projectId, { contact_email: receiver.trim(), clear_smtp: true }),
    onSuccess: () => {
      toast.success("Cette boîte mail n'est plus utilisée.");
      onSaved?.();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err, "Modification impossible. Réessayez.")),
  });
  const missing =
    mailbox !== null &&
    (!mailbox.address.trim() ||
      (!mailbox.password && !isLinked) ||
      (mailbox.provider === "other" && (!mailbox.host.trim() || !mailbox.port)));

  return (
    <div className={styles.body}>
      <form
        className={styles.section}
        aria-labelledby={`${id}-messages`}
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <h3 id={`${id}-messages`} className={styles.heading}>
          Messages du formulaire
        </h3>
        <p className={styles.text}>
          Tous les messages arrivent dans la page{" "}
          <Link href={`/projects/${projectId}/messages`}>Messages</Link>
          {receivesMail
            ? ", et par e-mail à l'adresse ci-dessous."
            : ". Pour les recevoir aussi par e-mail, reliez votre boîte mail ci-dessous."}
        </p>
        <Input
          id={`${id}-receiver`}
          type="email"
          label="Recevoir les messages à cette adresse"
          value={receiver}
          maxLength={254}
          placeholder="contact@mon-entreprise.fr"
          onChange={(event) => setReceiver(event.target.value)}
        />
        {!receiver.trim() && (
          <p className={styles.text}>
            Si ce champ reste vide : l&apos;adresse donnée à la création du site, sinon celle de
            votre compte.
          </p>
        )}
        {mailbox ? (
          <div className={styles.mailbox}>
            <MailboxFields
              value={mailbox}
              isLinked={isLinked}
              onChange={(change) => {
                save.reset();
                setMailbox({ ...mailbox, ...change });
              }}
            />
          </div>
        ) : (
          <div className={styles.linked}>
            <span className={styles.text}>
              {isLinked
                ? `Boîte mail reliée : ${savedMailbox(saved).address}`
                : "Aucune boîte mail reliée."}
            </span>
            <Button size="sm" variant="secondary" onClick={() => setMailbox(savedMailbox(saved))}>
              {isLinked ? "Modifier" : "Relier ma boîte mail"}
            </Button>
            {isLinked && (
              <Button
                size="sm"
                variant="ghost"
                isLoading={unlink.isPending}
                onClick={() => unlink.mutate()}
              >
                Ne plus l&apos;utiliser
              </Button>
            )}
          </div>
        )}
        {save.error && (
          <p role="alert" className={styles.error}>
            {errorMessage(save.error, "Enregistrement impossible. Réessayez.")}
          </p>
        )}
        <div className={styles.actions}>
          {mailbox && (
            <Button
              variant="secondary"
              disabled={save.isPending}
              onClick={() => {
                save.reset();
                setMailbox(null);
              }}
            >
              Annuler
            </Button>
          )}
          <Button type="submit" isLoading={save.isPending} disabled={missing || unlink.isPending}>
            {mailbox ? "Vérifier et enregistrer" : "Enregistrer"}
          </Button>
        </div>
      </form>

      <section className={styles.section} aria-labelledby={`${id}-import`}>
        <h3 id={`${id}-import`} className={styles.heading}>
          Votre site actuel
        </h3>
        <p className={styles.text}>
          Reprenez vos vraies photos, prestations, coordonnées et avis depuis votre site existant.
        </p>
        <SiteReimportSection
          projectId={projectId}
          initialUrl={initialSiteUrl}
          onImported={onSaved}
        />
      </section>
    </div>
  );
};

/** `Modal` ne rend son contenu qu'ouvert : le formulaire repart toujours des réglages du serveur. */
export const SiteSettingsModal: React.FC<SiteSettingsModalProps> = ({ isOpen, onClose, ...rest }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Paramètres du site">
    <SiteSettingsForm onClose={onClose} {...rest} />
  </Modal>
);
