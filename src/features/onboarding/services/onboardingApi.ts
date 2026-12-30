import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth";

export interface OnboardingQuestionOption {
  value: string;
  label: string;
  emoji?: string;
  description?: string;
}

export interface OnboardingQuestion {
  id: string;
  question: string;
  subtitle?: string;
  type:
    | "text"
    | "textarea"
    | "choice"
    | "multiselect"
    | "boolean"
    | "scale"
    | "url"
    | "color"
    | "freetext";
  options?: OnboardingQuestionOption[];
  placeholder?: string;
  required: boolean;
  max_length?: number;
  depends_on?: {
    question_id: string;
    value: string | string[];
  };
  /** Questions consécutives du même groupe : affichées ensemble sur un seul écran. */
  group?: { id: string; title: string; subtitle?: string };
}

export interface OnboardingStartResponse {
  session_id: string;
  project_id: string;
  questions: OnboardingQuestion[];
  /** Réponses d'un questionnaire interrompu, à pré-remplir. */
  answers?: Record<string, unknown>;
}

export interface BaseAnswersResponse {
  dynamic_questions: OnboardingQuestion[];
  session_id: string;
}

export interface DynamicAnswersResponse {
  brief: string;
  session_id: string;
  project_id: string;
}

export interface GenerateResponse {
  pages: Array<{
    slug: string;
    title: string;
    order_index: number;
    suggested_blocks: unknown[];
  }>;
  suggested_blocks_per_page: Record<string, unknown[]>;
  blocks_created?: number;
  project_id: string;
}

export interface OnboardingSessionState {
  session_id: string;
  project_id: string | null;
  status: "in_progress" | "completed";
  base_answers: Record<string, unknown>;
  dynamic_questions: OnboardingQuestion[];
  dynamic_answers: Record<string, unknown>;
  structured_brief: string | null;
  remaining_base_questions: string[];
  remaining_dynamic_questions: string[];
}

/** Données lues sur le site actuel du client (logo, couleur, photos, coordonnées, avis). */
export interface SiteImport {
  url: string;
  ok: boolean;
  error?: string;
  business_name: string | null;
  title: string | null;
  h1: string | null;
  tagline: string | null;
  logo: string | null;
  brand_color: string | null;
  brand_color_readable: { main: string; dark: string } | null;
  font: string | null;
  photos: string[];
  services: string[];
  phone: { display: string; href: string } | null;
  email: string | null;
  address: string | null;
  city: string | null;
  opening_hours: string[];
  socials: Array<{ network: string; url: string }>;
  rating: { value: number; count: number } | null;
  reviews: Array<{ text: string; author: string; rating: number }>;
}

export interface SiteImportResponse {
  site_import: SiteImport;
  useful: boolean;
  /** Réponses du formulaire à pré-remplir (id de question → valeur). */
  answers: Record<string, string>;
}

const getToken = () => useAuthStore.getState().token || undefined;

export const onboardingApi = {
  start: (projectId?: string): Promise<OnboardingStartResponse> => {
    return api.post<OnboardingStartResponse>(
      "/onboarding/start",
      { project_id: projectId },
      getToken(),
    );
  },

  submitBaseAnswers: (
    sessionId: string,
    answers: Record<string, unknown>,
  ): Promise<BaseAnswersResponse> => {
    return api.post<BaseAnswersResponse>(
      `/onboarding/${sessionId}/base-answers`,
      { answers },
      getToken(),
    );
  },

  submitDynamicAnswers: (
    sessionId: string,
    answers: Record<string, unknown>,
  ): Promise<DynamicAnswersResponse> => {
    return api.post<DynamicAnswersResponse>(
      `/onboarding/${sessionId}/dynamic-answers`,
      { answers },
      getToken(),
    );
  },

  generateSite: (
    sessionId: string,
    projectId: string,
  ): Promise<GenerateResponse> => {
    return api.post<GenerateResponse>(
      `/onboarding/${sessionId}/generate`,
      { project_id: projectId },
      getToken(),
    );
  },

  getSession: (sessionId: string): Promise<OnboardingSessionState> => {
    return api.get<OnboardingSessionState>(
      `/onboarding/${sessionId}`,
      getToken(),
    );
  },

  importSite: (url: string): Promise<SiteImportResponse> => {
    return api.post<SiteImportResponse>(
      "/onboarding/site-import",
      { url },
      getToken(),
    );
  },

  analyzeReferences: (
    urls: string,
  ): Promise<{ references: unknown[]; brief_block: string }> => {
    return api.post(
      "/onboarding/reference-lite",
      { urls },
      getToken(),
    );
  },
};
