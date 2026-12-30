"use client";

import React, { useState } from "react";
import Link from "next/link";
import { errorMessage, ApiError } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { CopyButton } from "@/shared/components/CopyButton";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { Modal } from "@/shared/components/Modal";
import { usePublication } from "../../hooks/usePublication";
import type { Publication } from "../../services/publicationApi";
import { AddressForm } from "./AddressForm";
import { AddressList } from "./AddressList";
import { ChecksSection } from "./ChecksSection";
import { QrCodeSection } from "./QrCodeSection";
import { ShareSection } from "./ShareSection";
import styles from "./PublishModal.module.css";

interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  /** Fichiers modifiés dans l'éditeur de code mais pas enregistrés. */
  unsavedFiles?: number;
  /** Transmet une demande de correction à l'IA. */
  onFix?: (instruction: string) => void;
  onOpenLegal?: () => void;
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

export const PublishModal: React.FC<PublishModalProps> = ({
  isOpen,
  onClose,
  projectId,
  unsavedFiles = 0,
  onFix,
  onOpenLegal,
}) => {
  const { publication, publish, unpublish, check, openShare, closeShare } = usePublication(
    projectId,
    isOpen,
  );
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const view = publication.data;

  const close = (): void => {
    setConfirmingRemoval(false);
    publish.reset();
    onClose();
  };

  // L'adresse de secours est technique et provisoire : on ne l'imprime pas.
  const ownAddress = view?.addresses.find(
    (address) => address.kind !== "direct" && address.state === "active",
  );

  const online = (site: Publication): React.ReactNode => (
    <>
      <section className={styles.online}>
        <p className={styles.onlineTitle}>
          <span className={styles.dot} aria-hidden="true" />
          Votre site est en ligne
          {site.published_at && ` depuis le ${formatDate(site.published_at)}`}
        </p>
        {site.url && (
          <div className={styles.linkRow}>
            {/* Pas de « noreferrer » : le propriétaire serait compté comme visiteur. */}
            <a href={site.url} target="_blank" rel="noopener" className={styles.link}>
              {site.url.replace(/^https?:\/\/|\/$/g, "")}
            </a>
            <CopyButton value={site.url} what="l'adresse du site" />
          </div>
        )}
      </section>
      {site.has_changes ? (
        <div className={styles.update}>
          <span>Vos dernières modifications ne sont pas encore en ligne.</span>
          <Button size="sm" variant="cta" isLoading={publish.isPending} onClick={() => publish.mutate({})}>
            Mettre à jour
          </Button>
        </div>
      ) : (
        <p className={styles.help}>La version en ligne est à jour.</p>
      )}
      <AddressList
        publication={site}
        isChecking={check.isPending}
        onCheck={() => check.mutate()}
      />
      {ownAddress && <QrCodeSection siteUrl={ownAddress.url} />}
      <details className={styles.details}>
        <summary>Changer d&apos;adresse</summary>
        <AddressForm
          key={`${site.subdomain}|${site.custom_domain}`}
          publication={site}
          submitLabel="Enregistrer et mettre à jour"
          isPending={publish.isPending}
          onSubmit={(addresses) => publish.mutate(addresses)}
        />
      </details>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={close} title={view?.status === "online" ? "Publication" : "Publier le site"}>
      {publication.isLoading && (
        <LoadingPanel variant="inline" message="Vérification de la publication…" />
      )}
      {publication.error && !view && (
        <p role="alert" className={styles.error}>
          {errorMessage(publication.error, "Informations indisponibles.")}{" "}
          <button type="button" className={styles.textButton} onClick={() => void publication.refetch()}>
            Réessayer
          </button>
        </p>
      )}
      {view && (
        <div className={styles.body}>
          {unsavedFiles > 0 && (
            <p className={styles.warning}>
              {unsavedFiles === 1
                ? "Un fichier modifié dans le code n'est pas enregistré : il ne sera pas publié."
                : `${unsavedFiles} fichiers modifiés dans le code ne sont pas enregistrés : ils ne seront pas publiés.`}
            </p>
          )}
          {publish.error && (
            <p role="alert" className={styles.error}>
              {errorMessage(publish.error, "Publication impossible. Réessayez dans un instant.")}
              {publish.error instanceof ApiError && [402, 403].includes(publish.error.status) && (
                <>
                  {" "}
                  <Link href="/dashboard#billing">Voir mon abonnement</Link>
                </>
              )}
            </p>
          )}
          {view.missing_images > 0 && (
            <p className={styles.warning}>
              {view.missing_images === 1
                ? "Une image n'a pas pu être copiée : elle dépend encore de son site d'origine et pourrait disparaître."
                : `${view.missing_images} images n'ont pas pu être copiées : elles dépendent encore de leur site d'origine et pourraient disparaître.`}
            </p>
          )}
          <ChecksSection projectId={projectId} onFix={onFix} onOpenLegal={onOpenLegal} />
          {view.status === "online" ? (
            online(view)
          ) : (
            <AddressForm
              publication={view}
              submitLabel="Mettre en ligne"
              isPending={publish.isPending}
              onSubmit={(addresses) => publish.mutate(addresses)}
            />
          )}
          <ShareSection
            share={view.share}
            isPending={openShare.isPending || closeShare.isPending}
            onOpen={() => openShare.mutate()}
            onClose={() => closeShare.mutate()}
          />
          {view.status === "online" && (
            <section className={styles.section}>
              {confirmingRemoval ? (
                <div className={styles.update}>
                  <span>Vos visiteurs ne verront plus le site. Votre travail est conservé.</span>
                  <Button
                    size="sm"
                    variant="danger"
                    isLoading={unpublish.isPending}
                    onClick={() =>
                      unpublish.mutate(undefined, { onSettled: () => setConfirmingRemoval(false) })
                    }
                  >
                    Retirer
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => setConfirmingRemoval(true)}
                >
                  Retirer le site du web
                </button>
              )}
            </section>
          )}
        </div>
      )}
    </Modal>
  );
};
