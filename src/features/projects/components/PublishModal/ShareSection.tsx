import React from "react";
import { Button } from "@/shared/components/Button";
import { CopyButton } from "@/shared/components/CopyButton";
import type { ShareLink } from "../../services/publicationApi";
import styles from "./PublishModal.module.css";

interface ShareSectionProps {
  share: ShareLink | null;
  isPending: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/** Lien privé vers le brouillon, pour un avis avant la mise en ligne. */
export const ShareSection: React.FC<ShareSectionProps> = ({ share, isPending, onOpen, onClose }) => (
  <section className={styles.section}>
    <h3 className={styles.sectionTitle}>Demander un avis</h3>
    {share ? (
      <>
        <div className={styles.linkRow}>
          <a href={share.url} target="_blank" rel="noopener noreferrer" className={styles.link}>
            {share.url.replace(/^https?:\/\//, "")}
          </a>
          <CopyButton value={share.url} what="le lien de relecture" />
        </div>
        <p className={styles.help}>
          Toute personne qui a ce lien voit la version en cours, jusqu&apos;au{" "}
          {new Date(share.expires_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.{" "}
          <button type="button" className={styles.textButton} disabled={isPending} onClick={onClose}>
            Désactiver le lien
          </button>
        </p>
      </>
    ) : (
      <>
        <p className={styles.help}>
          Envoyez un lien privé vers la version en cours, sans la publier. Il fonctionne 30 jours et
          n&apos;apparaît pas sur Google.
        </p>
        <Button size="sm" variant="secondary" isLoading={isPending} onClick={onOpen}>
          Créer un lien
        </Button>
      </>
    )}
  </section>
);
