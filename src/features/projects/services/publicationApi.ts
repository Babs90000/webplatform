import { api } from "@/lib/api";

export type AddressState = "active" | "dns" | "certificate" | "unavailable";

export interface SiteAddress {
  kind: "custom" | "subdomain" | "direct";
  url: string;
  state: AddressState;
  message: string;
}

export interface DnsRecord {
  type: "A" | "CNAME";
  name: string;
  value: string;
}

export interface ShareLink {
  url: string;
  expires_at: string;
}

export interface Publication {
  status: "online" | "offline";
  /** Meilleure adresse qui répond. */
  url: string | null;
  subdomain: string | null;
  suggested_subdomain: string | null;
  base_host: string;
  custom_domain: string | null;
  addresses: SiteAddress[];
  dns: DnsRecord[];
  published_at: string | null;
  /** Le brouillon diffère de ce qui est en ligne. */
  has_changes: boolean;
  /** Images restées à leur adresse d'origine lors de la publication. */
  missing_images: number;
  share: ShareLink | null;
}

export interface PublishAddresses {
  subdomain?: string;
  /** Chaîne vide : retire le domaine. */
  custom_domain?: string;
}

interface PublicationResponse {
  publication: Publication;
}

export const publicationApi = {
  /** `check` refait le contrôle des adresses au lieu de reprendre le dernier. */
  get: async (projectId: string, check = false): Promise<Publication> =>
    (
      await api.get<PublicationResponse>(
        `/projects/${projectId}/publication${check ? "?check=1" : ""}`,
      )
    ).publication,

  publish: async (projectId: string, addresses: PublishAddresses): Promise<Publication> =>
    (await api.post<PublicationResponse>(`/projects/${projectId}/publish`, addresses)).publication,

  unpublish: async (projectId: string): Promise<Publication> =>
    (await api.post<PublicationResponse>(`/projects/${projectId}/unpublish`, {})).publication,

  openShare: async (projectId: string): Promise<ShareLink | null> =>
    (await api.post<{ share: ShareLink | null }>(`/projects/${projectId}/share`, {})).share,

  closeShare: async (projectId: string): Promise<ShareLink | null> =>
    (await api.delete<{ share: ShareLink | null }>(`/projects/${projectId}/share`)).share,
};
