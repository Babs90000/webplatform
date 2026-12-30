import type { SiteImport } from "../services/onboardingApi";

const isBlank = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim().length === 0) ||
  (Array.isArray(value) && value.length === 0);

/**
 * Reprend les informations lues sur le site du client dans les réponses du brief.
 * Les réponses déjà données priment : seuls les champs vides sont remplis.
 * Retourne aussi la liste des champs remplis (pour l'afficher au client).
 */
export const applySiteImport = (
  answers: Record<string, unknown>,
  prefill: Record<string, string>,
  siteImport: SiteImport,
): { answers: Record<string, unknown>; filled: string[] } => {
  const next: Record<string, unknown> = { ...answers, site_import: siteImport };
  const filled: string[] = [];
  for (const [key, value] of Object.entries(prefill)) {
    if (!value || !isBlank(next[key])) continue;
    next[key] = value;
    filled.push(key);
  }
  return { answers: next, filled };
};

/** Libellés courts des champs pré-remplis, pour le message de confirmation. */
export const PREFILL_LABELS: Record<string, string> = {
  business_name: "nom",
  tagline: "accroche",
  location: "ville",
  contact_phone: "téléphone",
  contact_email: "email",
  address: "adresse",
  opening_hours: "horaires",
  brand_primary: "couleur",
  logo_url: "logo",
  real_reviews: "avis clients",
};

/** Nombre d'éléments réellement trouvés (pour le titre du récapitulatif). */
export const countFindings = (s: SiteImport): number =>
  [
    s.logo,
    s.brand_color,
    s.font,
    s.phone,
    s.email,
    s.address,
    s.opening_hours.length > 0,
    s.rating,
  ].filter(Boolean).length +
  s.photos.length +
  s.services.length +
  s.reviews.length;
