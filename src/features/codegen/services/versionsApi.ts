import { api } from "@/lib/api";
import type { ProjectFile } from "./codegenApi";

export type VersionKind = "generation" | "edition" | "audit" | "manuel" | "restauration";

/** État du site mis de côté juste avant une intervention. */
export interface SiteVersion {
  id: string;
  created_at: string;
  kind: VersionKind;
  /** L'intervention qui a suivi : « Mets le bouton en vert »… */
  label: string;
}

export const versionsApi = {
  list: async (projectId: string): Promise<SiteVersion[]> =>
    (await api.get<{ versions: SiteVersion[] }>(`/projects/${projectId}/versions`)).versions,

  /** Remet le site dans l'état d'une version ; renvoie ses fichiers. */
  restore: async (projectId: string, versionId: string): Promise<ProjectFile[]> =>
    (
      await api.post<{ files: ProjectFile[] }>(
        `/projects/${projectId}/versions/${encodeURIComponent(versionId)}/restore`,
        {},
      )
    ).files,
};
