import type { SiteImport } from "@/features/onboarding/services/onboardingApi";
import { PREFILL_LABELS, countFindings } from "@/features/onboarding/lib/siteImport";

/** Adresse du site actuel enregistrée dans le brief du projet (onboarding ou réimport). */
export const briefSiteUrl = (brief: unknown): string => {
  if (typeof brief !== "object" || brief === null) return "";
  const base = (brief as { base_answers?: unknown }).base_answers;
  if (typeof base !== "object" || base === null) return "";
  const url = (base as { website_url?: unknown }).website_url;
  return typeof url === "string" ? url.trim() : "";
};

/** Message de confirmation après « Réimporter mon site ». */
export const describeReimport = (siteImport: SiteImport, filled: string[]): string => {
  const count = countFindings(siteImport);
  const found = `${count} élément${count > 1 ? "s" : ""} retrouvé${count > 1 ? "s" : ""} sur votre site`;
  const labels = filled.map((key) => PREFILL_LABELS[key]).filter(Boolean);
  const completed = labels.length ? ` — réponses complétées : ${labels.join(", ")}` : "";
  return `${found}${completed}. Vos prochaines générations utiliseront ces vraies données.`;
};
