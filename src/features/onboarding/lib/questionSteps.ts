import type { OnboardingQuestion } from "../services/onboardingApi";

export interface QuestionStep {
  /** Identifiant stable de l'étape (id du groupe ou de la question seule). */
  key: string;
  title: string;
  subtitle?: string;
  questions: OnboardingQuestion[];
  grouped: boolean;
}

/**
 * Regroupe les questions consécutives d'un même groupe en une seule étape
 * (ex. téléphone, email, adresse, horaires → « Vos coordonnées »).
 */
export const buildQuestionSteps = (questions: OnboardingQuestion[]): QuestionStep[] => {
  const steps: QuestionStep[] = [];
  for (const q of questions) {
    const last = steps[steps.length - 1];
    if (q.group && last?.grouped && last.key === q.group.id) {
      last.questions.push(q);
      continue;
    }
    steps.push(
      q.group
        ? {
            key: q.group.id,
            title: q.group.title,
            subtitle: q.group.subtitle,
            questions: [q],
            grouped: true,
          }
        : {
            key: q.id,
            title: q.question,
            subtitle: q.subtitle,
            questions: [q],
            grouped: false,
          },
    );
  }
  return steps;
};
