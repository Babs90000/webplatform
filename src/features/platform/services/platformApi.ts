import { api } from "@/lib/api";

export interface PlatformQuotaResponse {
  quota: {
    sites_limit: number;
    sites_count: number;
    plan: string;
    can_create_site: boolean;
  };
  llm_tokens_month: number;
}

export const platformApi = {
  getQuota: (): Promise<PlatformQuotaResponse> => api.get<PlatformQuotaResponse>("/platform/quota"),
};
