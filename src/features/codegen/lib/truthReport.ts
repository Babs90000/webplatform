/**
 * Messages courts pour le rapport du garde-fou « vraies données » (côté serveur, après
 * génération) : ce qui a été corrigé automatiquement, et ce que le client doit vérifier.
 */

const KINDS: Array<[RegExp, string]> = [
  [/numéro|téléphone/i, "faux numéro"],
  [/email/i, "faux email"],
  [/témoignages/i, "faux avis"],
];

const quoted = (warning: string): string | null => warning.match(/«\s*(.+?)\s*»/)?.[1] ?? null;

export const summarizeTruthReport = (
  fixes: string[],
  warnings: string[],
): { fixes: string | null; warnings: string | null } => {
  const kinds = [
    ...new Set(
      fixes.flatMap((f) => KINDS.filter(([re]) => re.test(f)).map(([, label]) => label)),
    ),
  ];
  const stats = [...new Set(warnings.map(quoted).filter((q): q is string => Boolean(q)))];
  return {
    fixes: kinds.length
      ? `Contenu inventé corrigé automatiquement (${kinds.join(", ")}) — seules vos vraies informations sont affichées.`
      : null,
    warnings: stats.length
      ? `À vérifier : ${stats.slice(0, 3).map((q) => `« ${q} »`).join(", ")}${stats.length > 3 ? "…" : ""} ${stats.length > 1 ? "ne viennent" : "ne vient"} pas de vos réponses. Corrigez ou supprimez si c'est inexact.`
      : null,
  };
};
