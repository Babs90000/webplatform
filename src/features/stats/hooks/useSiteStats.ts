import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { statsApi, type StatsPeriod } from "../services/statsApi";

export const useSiteStats = (projectId: string, days: StatsPeriod) =>
  useQuery({
    queryKey: ["site-stats", projectId, days],
    queryFn: () => statsApi.read(projectId, days),
    // Les chiffres précédents restent affichés pendant un changement de période.
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
