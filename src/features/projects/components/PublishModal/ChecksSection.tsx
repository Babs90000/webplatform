import React from "react";
import { useQuery } from "@tanstack/react-query";
import { AI_ASSISTANT_NAME } from "@/lib/branding";
import { pageName } from "@/features/codegen/lib/pageNames";
import { Button } from "@/shared/components/Button";
import { siteQualityApi, type SiteCheck } from "../../services/siteQualityApi";
import styles from "./PublishModal.module.css";

interface ChecksSectionProps {
  projectId: string;
  onFix?: (instruction: string) => void;
  onOpenLegal?: () => void;
}

const HELP: Record<string, string> = {
  "missing-images": "Remplacez-les avec l'édition visuelle.",
  "fake-contacts": "Corrigez-les avec l'édition visuelle.",
};

const whereOf = ({ id, pages, examples }: SiteCheck): string => {
  if (id === "legal" || id === "no-contact" || id === "phone-hidden") return "";
  const names = pages.slice(0, 3).map(pageName).join(", ");
  const more = pages.length > 3 ? ` et ${pages.length - 3} autres` : "";
  return `${names}${more}${examples.length > 0 ? ` : ${examples.map((text) => `« ${text} »`).join(", ")}` : ""}`;
};

/** Demande unique, pour que l'IA corrige tout en un seul travail. */
export const fixInstruction = (checks: SiteCheck[]): string =>
  [
    "Corrige ces points avant la mise en ligne du site, sans rien changer d'autre :",
    ...checks
      .filter((check) => check.fix)
      .map((check) => {
        const examples = check.examples.length > 0 ? ` Exemples : ${check.examples.join(" ; ")}.` : "";
        return `- ${check.fix} Fichiers : ${check.pages.slice(0, 8).join(", ")}.${examples}`;
      }),
  ].join("\n");

/** Ce qu'un visiteur remarquerait, à corriger avant la mise en ligne. */
export const ChecksSection: React.FC<ChecksSectionProps> = ({ projectId, onFix, onOpenLegal }) => {
  const { data: checks } = useQuery({
    queryKey: ["site-checks", projectId],
    queryFn: () => siteQualityApi.checks(projectId),
    staleTime: 0,
  });
  // Un contrôle indisponible ne doit pas empêcher de publier.
  if (!checks) return null;
  if (checks.length === 0) {
    return <p className={styles.checked}>Contrôle du site : tout est en ordre.</p>;
  }

  const important = checks.filter((check) => check.level === "important").length;
  const fixable = checks.filter((check) => check.fix);
  return (
    <details className={styles.checks} open={important > 0}>
      <summary>
        {important > 0
          ? `${important} ${important > 1 ? "points importants" : "point important"} à régler`
          : `${checks.length} ${checks.length > 1 ? "conseils" : "conseil"} pour améliorer le site`}
      </summary>
      <ul className={styles.checkList}>
        {checks.map((check) => (
          <li key={check.id} className={check.level === "important" ? styles.important : undefined}>
            <span className={styles.checkTitle}>{check.title}</span>
            {(whereOf(check) || HELP[check.id]) && (
              <span className={styles.help}>
                {[whereOf(check), check.fix ? "" : HELP[check.id]].filter(Boolean).join(". ")}
              </span>
            )}
            {check.id === "legal" && onOpenLegal && (
              <button type="button" className={styles.textButton} onClick={onOpenLegal}>
                Ajouter mes mentions légales
              </button>
            )}
          </li>
        ))}
      </ul>
      {onFix && fixable.length > 0 && (
        <Button size="sm" variant="secondary" onClick={() => onFix(fixInstruction(checks))}>
          Faire corriger par {AI_ASSISTANT_NAME}
        </Button>
      )}
    </details>
  );
};
