import { useEffect, useEffectEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getProjectStudioPath } from "@/lib/projectRoutes";
import { useStudioStore } from "../store/studioStore";

/**
 * Première génération à la sortie de l'assistant (`?generate=1`).
 * Une seule fois par projet, et jamais par-dessus un site existant.
 */
export const useAutoGenerate = (
  projectId: string,
  /** Inconnu tant que les fichiers du projet ne sont pas chargés. */
  hasSite: boolean | undefined,
  generate: () => void,
): void => {
  const router = useRouter();
  const requested = useSearchParams().get("generate") === "1";
  const launch = useEffectEvent(generate);

  useEffect(() => {
    if (!requested || hasSite === undefined) return;
    router.replace(getProjectStudioPath(projectId), { scroll: false });
    const key = `wp-studio-auto-generate-${projectId}`;
    if (hasSite || sessionStorage.getItem(key) || useStudioStore.getState().job) return;
    sessionStorage.setItem(key, "1");
    launch();
  }, [requested, hasSite, projectId, router]);
};
