"use client";

import React, { useState } from "react";
import {
  Check,
  Clock,
  Mail,
  MapPin,
  Phone,
  ScanSearch,
  Star,
  Type,
} from "lucide-react";
import styles from "./SiteImportPanel.module.css";
import { Button } from "@/shared/components/Button";
import { Icon } from "@/shared/components/Icon";
import { ApiError } from "@/lib/api";
import {
  onboardingApi,
  type SiteImportResponse,
} from "../../services/onboardingApi";
import {
  PREFILL_LABELS,
  applySiteImport,
  countFindings,
} from "../../lib/siteImport";

interface SiteImportPanelProps {
  url: string;
  answers: Record<string, unknown>;
  /** Réponses complétées + liste des champs remplis depuis le site. */
  onApply: (next: Record<string, unknown>, filled: string[]) => void;
}

const isProbablyUrl = (value: string): boolean =>
  /^(https?:\/\/)?[^\s/]+\.[a-z]{2,}(\/\S*)?$/i.test(value.trim());

/**
 * « Partir de votre site actuel » : lit le site du client et propose de reprendre
 * ses vraies données (logo, couleur, photos, prestations, coordonnées, avis) dans le brief.
 */
export const SiteImportPanel: React.FC<SiteImportPanelProps> = ({
  url,
  answers,
  onApply,
}) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SiteImportResponse | null>(null);
  const [analyzedUrl, setAnalyzedUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [filled, setFilled] = useState<string[] | null>(null);

  const trimmed = url.trim();
  const stale = Boolean(result) && analyzedUrl !== trimmed;
  const alreadyApplied =
    !stale &&
    Boolean(result) &&
    (answers.site_import as { url?: string } | undefined)?.url ===
      result?.site_import.url;

  const analyze = async () => {
    setError(null);
    setFilled(null);
    setLoading(true);
    try {
      const res = await onboardingApi.importSite(trimmed);
      setResult(res);
      setAnalyzedUrl(trimmed);
      if (!res.useful) {
        setError(
          "Nous n'avons trouvé presque rien d'exploitable sur ce site — pas d'inquiétude, la suite du questionnaire suffit.",
        );
      }
    } catch (err) {
      setResult(null);
      setError(
        err instanceof ApiError
          ? err.message
          : "Impossible d'analyser ce site pour le moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  const apply = () => {
    if (!result) return;
    const next = applySiteImport(answers, result.answers, result.site_import);
    onApply(next.answers, next.filled);
    setFilled(next.filled);
  };

  if (!trimmed || !isProbablyUrl(trimmed)) {
    return (
      <p className={styles.hint}>
        Pas encore de site ? Passez simplement à la question suivante.
      </p>
    );
  }

  const s = result && !stale ? result.site_import : null;

  return (
    <div className={styles.panel} data-testid="site-import-panel">
      {!s && (
        <div className={styles.intro}>
          <div className={styles.introText}>
            <strong>Partir de votre site actuel</strong>
            <span>
              Logo, couleurs, vraies photos, prestations, coordonnées et avis
              Google : on reprend tout ce qui existe déjà.
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void analyze()}
            isLoading={loading}
          >
            <Icon icon={ScanSearch} size="sm" />
            Analyser mon site
          </Button>
        </div>
      )}

      {error && (
        <p className={styles.error} role="status">
          {error}
        </p>
      )}

      {s && result?.useful && (
        <div className={styles.result}>
          <div className={styles.resultHead}>
            <span className={styles.found}>
              <Icon icon={Check} size="sm" />
              {countFindings(s)} éléments trouvés sur votre site
            </span>
            <button
              type="button"
              className={styles.rescan}
              onClick={() => void analyze()}
              disabled={loading}
            >
              Relancer
            </button>
          </div>

          <div className={styles.identity}>
            {s.logo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                className={styles.logo}
                src={s.logo}
                alt={s.business_name ?? "Logo"}
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className={styles.logoText}>
                {s.business_name ?? "Votre entreprise"}
              </span>
            )}
            <div className={styles.identityMeta}>
              {s.business_name && <strong>{s.business_name}</strong>}
              {s.tagline && <span className={styles.tagline}>{s.tagline}</span>}
            </div>
            {s.brand_color && (
              <span
                className={styles.swatch}
                style={{ background: s.brand_color_readable?.main ?? s.brand_color }}
                title={`Couleur de marque ${s.brand_color}`}
                aria-label={`Couleur de marque ${s.brand_color}`}
              />
            )}
          </div>

          {s.photos.length > 0 && (
            <div className={styles.photos} aria-label="Photos trouvées">
              {s.photos.slice(0, 4).map((p) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={p}
                  src={p}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ))}
              {s.photos.length > 4 && (
                <span className={styles.more}>+{s.photos.length - 4}</span>
              )}
            </div>
          )}

          {s.services.length > 0 && (
            <div className={styles.chips}>
              {s.services.map((svc) => (
                <span key={svc} className={styles.chip}>
                  {svc}
                </span>
              ))}
            </div>
          )}

          <ul className={styles.facts}>
            {s.phone && (
              <li>
                <Icon icon={Phone} size="sm" /> {s.phone.display}
              </li>
            )}
            {s.email && (
              <li>
                <Icon icon={Mail} size="sm" /> {s.email}
              </li>
            )}
            {s.address && (
              <li>
                <Icon icon={MapPin} size="sm" /> {s.address}
              </li>
            )}
            {s.opening_hours.length > 0 && (
              <li>
                <Icon icon={Clock} size="sm" /> {s.opening_hours.join(" · ")}
              </li>
            )}
            {s.font && (
              <li>
                <Icon icon={Type} size="sm" /> Police {s.font}
              </li>
            )}
            {s.rating && (
              <li>
                <Icon icon={Star} size="sm" />{" "}
                {String(s.rating.value).replace(".", ",")}/5 sur {s.rating.count} avis
                {s.reviews.length > 0 &&
                  ` · ${s.reviews.length} avis repris`}
              </li>
            )}
          </ul>

          {filled ? (
            <p className={styles.applied} role="status">
              <Icon icon={Check} size="sm" />
              {filled.length > 0
                ? `Repris : ${filled.map((k) => PREFILL_LABELS[k] ?? k).join(", ")}. Vérifiez-les aux étapes suivantes.`
                : "Données associées au brief — vos réponses existantes sont conservées."}
            </p>
          ) : (
            <div className={styles.actions}>
              <Button size="sm" onClick={apply} disabled={alreadyApplied}>
                Utiliser ces informations
              </Button>
              <span className={styles.note}>
                Vos réponses déjà saisies ne sont jamais écrasées.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
