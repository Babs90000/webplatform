import { api } from "@/lib/api";

export interface SearchVerification {
  google?: string;
  bing?: string;
}

/** Ancienne adresse, sans domaine ni barre, et page qui la remplace. */
export interface OldAddress {
  from: string;
  to: string;
}

/** `to` vaut `null` quand aucune page ne ressemble à l'ancienne. */
export interface SuggestedAddress {
  from: string;
  to: string | null;
}

export interface Visibility {
  verification: SearchVerification;
  old_addresses: OldAddress[];
  /** Pages déjà mises en ligne puis retirées, sans redirection. */
  retired: SuggestedAddress[];
  pages: Array<{ path: string; title: string }>;
  previous_site_url: string;
}

const base = (projectId: string): string => `/projects/${projectId}/search-visibility`;

export const visibilityApi = {
  get: (projectId: string): Promise<Visibility> => api.get<Visibility>(base(projectId)),

  /** Champ vide : la balise est retirée du site. */
  saveVerification: (
    projectId: string,
    value: SearchVerification,
  ): Promise<{ verification: SearchVerification }> =>
    api.put(`${base(projectId)}/verification`, value),

  saveOldAddresses: (
    projectId: string,
    old_addresses: OldAddress[],
  ): Promise<{ old_addresses: OldAddress[] }> =>
    api.put(`${base(projectId)}/old-addresses`, { old_addresses }),

  /** Lit les pages de l'ancien site ; `total` compte aussi celles qui existent déjà ici. */
  scan: (projectId: string, url: string): Promise<{ total: number; found: SuggestedAddress[] }> =>
    api.post(`${base(projectId)}/scan`, { url }),
};
