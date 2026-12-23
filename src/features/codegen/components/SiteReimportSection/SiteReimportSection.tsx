"use client";

import React, { useState } from "react";
import { CheckCircle, Info, ScanSearch } from "lucide-react";
import styles from "./SiteReimportSection.module.css";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { Icon } from "@/shared/components/Icon";
import { ApiError } from "@/lib/api";
import { projectsApi } from "@/features/projects/services/projectsApi";
import { describeReimport } from "../../lib/siteReimport";

interface SiteReimportSectionProps {
  projectId: string;
  /** Adresse déjà connue (brief du projet), modifiable. */
  initialUrl?: string;
  /** Appelé après mise à jour du brief (pour recharger le projet). */
  onImported?: () => void;
}

/**
 * « Réimporter mon site » : relit le site actuel du client (logo, couleur, photos,
 * prestations, coordonnées, avis) et met à jour le brief, pour les projets créés avant
 * l'import ou quand le site a changé. Les réponses déjà données par le client priment.
 */
export const SiteReimportSection: React.FC<SiteReimportSectionProps> = ({
  projectId,
  initialUrl = "",
  onImported,
}) => {
  const [url, setUrl] = useState(initialUrl);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reimport = async (): Promise<void> => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await projectsApi.reimportSite(projectId, url.trim() || undefined);
      setUrl(res.site_import.url);
      setMessage(describeReimport(res.site_import, res.filled));
      onImported?.();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Impossible de lire ce site pour le moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.root} data-testid="site-reimport">
      <div className={styles.row}>
        <Input
          label="Adresse de votre site actuel"
          name="site_reimport_url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.mon-entreprise.fr"
        />
        <Button
          variant="secondary"
          onClick={() => void reimport()}
          isLoading={loading}
          disabled={loading || !url.trim()}
        >
          <Icon icon={ScanSearch} size="sm" />
          Réimporter mon site
        </Button>
      </div>

      {message && (
        <p className={styles.ok} role="status">
          <Icon icon={CheckCircle} size="sm" />
          <span>{message}</span>
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          <Icon icon={Info} size="sm" />
          <span>{error}</span>
        </p>
      )}
      {!message && !error && (
        <p className={styles.hint}>
          Le site déjà généré n&apos;est pas modifié : relancez une génération ou demandez
          une retouche pour profiter des nouvelles informations.
        </p>
      )}
    </div>
  );
};
