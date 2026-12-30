import type { CodegenJob } from "../services/codegenApi";
import { pageName } from "./pageNames";

export interface JobOutcome {
  kind: "done" | "cancelled" | "failed";
  /** Message laissé dans la conversation. */
  message: string;
  /** Des fichiers du site ont changé. */
  changed: boolean;
}

const listPages = (paths: string[]): string => {
  const names = [...new Set(paths.map((path) => pageName(path).toLowerCase()))];
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}`;
};

const reviewSentence = (score: number | undefined, ready: boolean | undefined): string => {
  if (typeof score !== "number") return "";
  return ready === false
    ? `Relecture : ${score}/100. Vérifiez le site avant de le publier.`
    : `Relecture : ${score}/100.`;
};

/** Ce qui s'est réellement passé, dit simplement au client. */
export const describeOutcome = (job: CodegenJob): JobOutcome => {
  const { result } = job;
  if (job.status !== "completed") {
    return {
      kind: result?.cancelled ? "cancelled" : "failed",
      message: job.error || "Le travail n'a pas abouti. Votre site n'a pas changé.",
      changed: false,
    };
  }
  const paths = result?.changed_paths ?? [];
  const review = reviewSentence(result?.review_score, result?.client_ready);
  const sentences: string[] = [];
  if (job.type === "generate") {
    sentences.push(
      "Votre site est prêt. Parcourez-le, puis dites-moi ici ce que vous voulez changer.",
      review,
    );
  } else if (job.type === "audit") {
    sentences.push(
      review || "Relecture terminée.",
      paths.length > 0 ? `Corrigé : ${listPages(paths)}.` : "Rien à corriger.",
    );
  } else {
    sentences.push(
      result?.note ?? "",
      paths.length > 0 ? `Modifié : ${listPages(paths)}.` : result?.note ? "" : "Modification terminée.",
      review,
    );
  }
  return {
    kind: "done",
    message: sentences.filter(Boolean).join("\n"),
    changed: job.type !== "edit" || paths.length > 0,
  };
};
