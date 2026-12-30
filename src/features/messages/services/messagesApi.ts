import { api } from "@/lib/api";

/** Message laissé par un visiteur sur le formulaire d'un site. */
export interface SiteMessage {
  id: string;
  project_id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  created_at: string;
  read_at: string | null;
}

export interface UnreadCounts {
  total: number;
  /** Nombre de messages non lus par projet. */
  projects: Record<string, number>;
}

export const MESSAGES_PER_PAGE = 50;

export const messagesApi = {
  unread: (): Promise<UnreadCounts> => api.get<UnreadCounts>("/projects/messages/unread"),

  list: async (projectId: string, before?: string): Promise<SiteMessage[]> => {
    const query = new URLSearchParams({ limit: String(MESSAGES_PER_PAGE) });
    if (before) query.set("before", before);
    return (
      await api.get<{ messages: SiteMessage[] }>(`/projects/${projectId}/messages?${query}`)
    ).messages;
  },

  /** Tous les messages d'un site, du plus récent au plus ancien. */
  all: async (projectId: string): Promise<SiteMessage[]> => {
    const messages = new Map<string, SiteMessage>();
    for (;;) {
      const page = await messagesApi.list(projectId, [...messages.values()].at(-1)?.created_at);
      const known = messages.size;
      for (const message of page) messages.set(message.id, message);
      if (page.length < MESSAGES_PER_PAGE || messages.size === known) return [...messages.values()];
    }
  },

  mark: async (projectId: string, messageId: string, read: boolean): Promise<SiteMessage> =>
    (
      await api.patch<{ message: SiteMessage }>(`/projects/${projectId}/messages/${messageId}`, {
        read,
      })
    ).message,

  remove: (projectId: string, messageId: string): Promise<void> =>
    api.delete(`/projects/${projectId}/messages/${messageId}`),
};
