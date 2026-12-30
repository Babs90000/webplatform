import { api } from "@/lib/api";
import type { ProjectFile } from "@/features/codegen/services/codegenApi";

/** Dates comprises, au format AAAA-MM-JJ. */
export interface Announcement {
  text: string;
  from?: string;
  until?: string;
}

export interface AnnouncementState {
  announcement: Announcement | null;
  running: boolean;
}

export type ContactKind = "phone" | "email";

export type SiteContacts = Record<ContactKind, Array<{ value: string; pages: number }>>;

interface ContactChange {
  files: ProjectFile[];
  changed: number;
  /** Les messages du formulaire arrivent désormais à la nouvelle adresse. */
  messages_follow: boolean;
}

export interface FoundText {
  total: number;
  pages: number;
  examples: Array<{ path: string; text: string }>;
  /** Aussi écrit par un script, que le remplacement ne touche pas. */
  in_scripts: boolean;
}

export const siteUpdatesApi = {
  announcement: (projectId: string): Promise<AnnouncementState> =>
    api.get<AnnouncementState>(`/projects/${projectId}/announcement`),

  /** Texte vide : l'annonce est retirée. */
  saveAnnouncement: (projectId: string, value: Announcement): Promise<AnnouncementState> =>
    api.put<AnnouncementState>(`/projects/${projectId}/announcement`, value),

  contacts: (projectId: string): Promise<SiteContacts> =>
    api.get<SiteContacts>(`/projects/${projectId}/contacts`),

  changeContact: (
    projectId: string,
    change: { kind: ContactKind; from: string; to: string },
  ): Promise<ContactChange> => api.put<ContactChange>(`/projects/${projectId}/contacts`, change),

  searchText: (projectId: string, from: string): Promise<FoundText> =>
    api.post<FoundText>(`/projects/${projectId}/texts/search`, { from }),

  replaceText: (
    projectId: string,
    change: { from: string; to: string },
  ): Promise<{ files: ProjectFile[]; changed: number }> =>
    api.put(`/projects/${projectId}/texts`, change),
};
