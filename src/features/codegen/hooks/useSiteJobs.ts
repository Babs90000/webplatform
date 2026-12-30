import { useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createSiteJobs, type SiteJobs } from "../lib/siteJobs";
import { useStudioStore } from "../store/studioStore";
import { projectFilesKey } from "./useProjectFiles";

/** Travaux d'IA du projet ouvert dans le studio. */
export const useSiteJobs = (projectId: string): SiteJobs => {
  const queryClient = useQueryClient();
  const jobs = useMemo(
    () =>
      createSiteJobs(projectId, () =>
        queryClient.refetchQueries({ queryKey: projectFilesKey(projectId) }),
      ),
    [projectId, queryClient],
  );

  useEffect(() => {
    useStudioStore.getState().setStudioProjectId(projectId);
    void jobs.resume();
    // Un travail a pu être lancé dans un autre onglet pendant l'absence.
    const onFocus = (): void => void jobs.resume();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      jobs.close();
    };
  }, [jobs, projectId]);

  return jobs;
};
