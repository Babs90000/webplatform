import { api } from "@/lib/api";

export interface StatsTotals {
  views: number;
  visits: number;
  messages: number;
}

export interface StatsRow {
  label: string;
  total: number;
}

export interface StatsDay {
  day: string;
  views: number;
  visits: number;
}

export interface SiteStatsData {
  /** Faux tant que le serveur n'enregistre pas les visites. */
  available: boolean;
  days: StatsDay[];
  totals: StatsTotals;
  previous: StatsTotals;
  pages: StatsRow[];
  sources: StatsRow[];
  devices: { mobile: number; desktop: number };
}

export type StatsPeriod = 7 | 30 | 84;

export const statsApi = {
  read: (projectId: string, days: StatsPeriod): Promise<SiteStatsData> =>
    api.get<SiteStatsData>(`/projects/${projectId}/stats?days=${days}`),
};
