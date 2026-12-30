import { api } from "@/lib/api";
import type { ProjectFile } from "@/features/codegen/services/codegenApi";

export interface SiteCheck {
  id: string;
  level: "important" | "conseil";
  title: string;
  examples: string[];
  pages: string[];
  /** Demande à transmettre à l'IA ; `null` si seul le client a la réponse. */
  fix: string | null;
}

export interface LegalDetails {
  name: string;
  status: string;
  siret: string;
  address: string;
  phone: string;
  email: string;
  director: string;
}

interface LegalResponse {
  exists: boolean;
  details: Partial<LegalDetails>;
}

export const siteQualityApi = {
  checks: async (projectId: string): Promise<SiteCheck[]> =>
    (await api.get<{ checks: SiteCheck[] }>(`/projects/${projectId}/checks`)).checks,

  legal: (projectId: string): Promise<LegalResponse> =>
    api.get<LegalResponse>(`/projects/${projectId}/legal`),

  saveLegal: async (projectId: string, details: LegalDetails): Promise<ProjectFile[]> =>
    (await api.put<{ files: ProjectFile[] }>(`/projects/${projectId}/legal`, details)).files,
};
