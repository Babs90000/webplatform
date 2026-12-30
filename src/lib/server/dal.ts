/**
 * Data Access Layer — Server Components uniquement.
 * React.cache() garantit l'exécution une seule fois par requête (déduplication).
 */

import { cache } from "react";
import { cookies } from "next/headers";
import { apiServer } from "./apiServer";
import type { Project } from "@/types";
import type { BillingStatusResponse } from "@/features/billing/services/billingApi";
import type { ProjectListFilter } from "@/features/projects/services/projectsApi";

const TOKEN_COOKIE = "webplatform_token";

/** Lit le JWT depuis le cookie (décodé, sans "undefined"). */
export const getServerToken = cache(async (): Promise<string | null> => {
  const store = await cookies();
  const raw = store.get(TOKEN_COOKIE)?.value;
  if (!raw || raw === "undefined") return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
});

interface ProjectsListResponse {
  projects: Project[];
}

/*
 * Une erreur doit remonter : `prefetchQuery` l'ignore et le navigateur refait la
 * demande. Renvoyer `null` ferait passer une panne pour un compte sans projet.
 */
const requireToken = async (): Promise<string> => {
  const token = await getServerToken();
  if (!token) throw new Error("Utilisateur non connecté");
  return token;
};

export const getServerProjects = cache(
  async (filter: ProjectListFilter = "active"): Promise<Project[]> => {
    const data = await apiServer.get<ProjectsListResponse>(
      `/projects?filter=${filter}`,
      await requireToken(),
    );
    return data.projects;
  },
);

export const getServerBilling = cache(
  async (): Promise<BillingStatusResponse> =>
    apiServer.get<BillingStatusResponse>("/billing/status", await requireToken()),
);
