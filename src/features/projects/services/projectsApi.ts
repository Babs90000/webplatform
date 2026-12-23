import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import type { Project, CreateProjectBody, UpdateProjectBody, ProjectSmtpSettingsInput } from "@/types";
import type { SiteImport } from "@/features/onboarding/services/onboardingApi";

export interface ReimportSiteResponse {
  site_import: SiteImport;
  /** Champs du brief complétés depuis le site (ceux que le client avait laissés vides). */
  filled: string[];
}

const getToken = () => useAuthStore.getState().token || undefined;

interface ProjectsListResponse {
  projects: Project[];
}

interface ProjectResponse {
  project: Project;
}

export type ProjectListFilter = "active" | "archived" | "trash";

export const projectsApi = {
  getAll: async (filter: ProjectListFilter = "active"): Promise<Project[]> => {
    const data = await api.get<ProjectsListResponse>(
      `/projects?filter=${filter}`,
      getToken(),
    );
    return data.projects;
  },

  getById: async (id: string): Promise<Project> => {
    const data = await api.get<ProjectResponse>(`/projects/${id}`, getToken());
    return data.project;
  },

  create: async (data: CreateProjectBody): Promise<Project> => {
    const res = await api.post<ProjectResponse>("/projects", data, getToken());
    return res.project;
  },

  update: async (id: string, data: UpdateProjectBody): Promise<Project> => {
    const res = await api.put<ProjectResponse>(`/projects/${id}`, data, getToken());
    return res.project;
  },

  delete: (id: string, permanent = false): Promise<void> => {
    const query = permanent ? "?permanent=true" : "";
    return api.delete(`/projects/${id}${query}`, getToken());
  },

  trash: (id: string): Promise<void> => {
    return api.post(`/projects/${id}/trash`, {}, getToken());
  },

  restore: async (id: string): Promise<Project> => {
    const res = await api.post<ProjectResponse>(
      `/projects/${id}/restore`,
      {},
      getToken(),
    );
    return res.project;
  },

  publish: async (
    id: string,
    data: { custom_domain?: string; subdomain?: string },
  ): Promise<{ project: Project; published_url: string }> => {
    return api.post<{ project: Project; published_url: string }>(
      `/projects/${id}/publish`,
      data,
      getToken(),
    );
  },

  updateSettings: async (
    id: string,
    data: ProjectSmtpSettingsInput,
  ): Promise<Project> => {
    const res = await api.put<ProjectResponse>(
      `/projects/${id}/settings`,
      data,
      getToken(),
    );
    return res.project;
  },

  /** Relit le site actuel du client et reconstruit le brief (les réponses du client priment). */
  reimportSite: async (id: string, url?: string): Promise<ReimportSiteResponse> => {
    return api.post<ReimportSiteResponse>(
      `/projects/${id}/site-import`,
      url ? { url } : {},
      getToken(),
    );
  },

  testSmtp: async (
    id: string,
    data: Omit<ProjectSmtpSettingsInput, "contact_email" | "clear_smtp">,
  ): Promise<{ ok: boolean; message?: string }> => {
    return api.post<{ ok: boolean; message?: string }>(
      `/projects/${id}/settings/test-smtp`,
      data,
      getToken(),
    );
  },
};
