import { getStoredUser } from "@/lib/authToken";
import type { OnboardingQuestion } from "../services/onboardingApi";

/** Questionnaire en cours, gardé dans l'onglet : un rechargement ne perd pas les réponses. */
export interface SavedProgress {
  phase: "base" | "dynamic" | "variants";
  sessionId: string;
  projectId: string;
  baseQuestions: OnboardingQuestion[];
  dynamicQuestions: OnboardingQuestion[];
  answers: Record<string, unknown>;
  prefilled: string[];
  currentStep: number;
  selectedStyle: string | null;
}

/** Une entrée par compte : un autre client connecté dans le même onglet n'y a pas accès. */
const key = (): string => {
  const user = getStoredUser();
  return `wp-questionnaire-${user?.id ?? ""}-${user?.tenant_id ?? ""}`;
};

const isProgress = (value: unknown): value is SavedProgress => {
  const saved = value as SavedProgress | null;
  return (
    !!saved?.sessionId &&
    !!saved.projectId &&
    ["base", "dynamic", "variants"].includes(saved.phase) &&
    Array.isArray(saved.baseQuestions) &&
    saved.baseQuestions.length > 0 &&
    Array.isArray(saved.dynamicQuestions) &&
    Array.isArray(saved.prefilled) &&
    Number.isInteger(saved.currentStep) &&
    typeof saved.answers === "object" &&
    saved.answers !== null
  );
};

// Stockage plein ou refusé par le navigateur : le questionnaire marche quand même.
export const readProgress = (): SavedProgress | null => {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key()) ?? "null");
    return isProgress(saved) ? saved : null;
  } catch {
    return null;
  }
};

export const saveProgress = (progress: SavedProgress): void => {
  try {
    sessionStorage.setItem(key(), JSON.stringify(progress));
  } catch {
    /* voir ci-dessus */
  }
};

export const clearProgress = (): void => {
  try {
    sessionStorage.removeItem(key());
  } catch {
    /* voir ci-dessus */
  }
};
