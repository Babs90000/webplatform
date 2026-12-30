import { api, apiFetch, isTemporaryError } from "@/lib/api";

export interface ProjectFile {
  id: string;
  project_id: string;
  tenant_id: string;
  path: string;
  content: string;
  updated_at: string;
}

export interface ArchitectPlan {
  design_system: {
    palette: Record<string, string>;
    fonts: { heading: string; body: string };
    vibe: string;
    css_approach: string;
  };
  pages: Array<{ path: string; title: string; purpose: string }>;
}

/** Suivi d'un travail d'IA, tel que le serveur l'enregistre. */
export type CodegenEvent =
  | { type: "architect_start" }
  | { type: "architect_done"; plan: ArchitectPlan }
  | { type: "codegen_start" }
  | { type: "file_start"; path: string }
  | { type: "file_saved"; path: string }
  /** Le site est enregistré : la suite ne peut que l'améliorer. */
  | { type: "site_saved" }
  | { type: "notice"; message: string }
  | { type: "audit_start"; mode: "manual" | "auto" }
  | { type: "review_start"; round: number }
  | {
      type: "review_done";
      round: number;
      score: number;
      pass: boolean;
      summary: string;
      expert_scores: {
        directeur_artistique: number;
        designer_ux: number;
        redacteur: number;
        seo: number;
        cro: number;
        accessibilite: number;
      };
      issues_count: number;
    }
  | {
      type: "polish_start";
      pass: number;
      max_passes: number;
      score: number;
      issues_count: number;
      high_count: number;
    }
  | { type: "polish_done"; pass: number; max_passes: number }
  | { type: "review_quality_warning"; score: number; summary: string }
  /** Garde-fou « vraies données » : contenus inventés corrigés, points à vérifier. */
  | { type: "truth_report"; fixes: string[]; warnings: string[] }
  | ({ type: "done" } & CodegenResult)
  | { type: "error"; message: string };

export interface CodegenResult {
  files_created?: number;
  review_score?: number;
  client_ready?: boolean;
  changed_paths?: string[];
  /** Réponse de l'IA au client. */
  note?: string;
  cancelled?: boolean;
}

export type CodegenJobStatus = "queued" | "running" | "completed" | "failed";
export type CodegenJobType = "generate" | "edit" | "audit";
export type QualityMode = "fast" | "premium";

export interface CodegenJob {
  id: string;
  project_id: string;
  type: CodegenJobType;
  status: CodegenJobStatus;
  instruction: string | null;
  progress: {
    status_message?: string;
    quality_mode?: string;
    site_saved?: boolean;
    /** État du site mis de côté avant ce travail. */
    version_id?: string | null;
  };
  result: CodegenResult | null;
  error: string | null;
  event_count: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface CodegenJobStart {
  job_id: string;
  status: CodegenJobStatus;
  resumed: boolean;
}

interface CodegenJobPoll {
  job: CodegenJob;
  events: CodegenEvent[];
  event_count: number;
}

const project = (projectId: string): string => `/projects/${projectId}`;

export const fetchProjectFiles = async (projectId: string): Promise<ProjectFile[]> =>
  (await api.get<{ files: ProjectFile[] }>(`${project(projectId)}/files`)).files;

export const saveProjectFile = async (
  projectId: string,
  path: string,
  content: string,
): Promise<ProjectFile> =>
  (await api.put<{ file: ProjectFile }>(`${project(projectId)}/files`, { path, content })).file;

export const fetchSiteZip = async (projectId: string): Promise<Blob> =>
  (await apiFetch(`${project(projectId)}/codegen/export.zip`)).blob();

export interface ProjectAsset {
  id: string;
  filename: string;
  public_url: string;
  mime_type?: string | null;
  created_at?: string;
}

/** Ajoute une image à la médiathèque ; renvoie son adresse. */
export const uploadProjectAsset = async (projectId: string, file: File): Promise<string> => {
  const form = new FormData();
  form.append("file", file);
  const { asset } = await api.upload<{ asset: ProjectAsset }>(
    `${project(projectId)}/assets`,
    form,
  );
  return asset.public_url;
};

/** Médiathèque du projet (images importées, photos reprises du site actuel). */
export const listProjectAssets = async (projectId: string): Promise<ProjectAsset[]> => {
  const { assets } = await api.get<{ assets?: ProjectAsset[] }>(`${project(projectId)}/assets`);
  return Array.isArray(assets) ? assets : [];
};

const jobsPath = (projectId: string): string => `${project(projectId)}/codegen/jobs`;

export const startGenerateJob = (
  projectId: string,
  options: { quality_mode?: QualityMode; style_override?: string } = {},
): Promise<CodegenJobStart> =>
  api.post<CodegenJobStart>(`${project(projectId)}/codegen/generate`, {
    quality_mode: options.quality_mode,
    style_override: options.style_override?.trim() || undefined,
  });

export const startEditJob = (
  projectId: string,
  instruction: string,
  /** Page affichée : « ce titre » désigne celui que le client a sous les yeux. */
  page?: string,
): Promise<CodegenJobStart> =>
  api.post<CodegenJobStart>(`${project(projectId)}/codegen/edit`, { instruction, page });

export const startAuditJob = (projectId: string): Promise<CodegenJobStart> =>
  api.post<CodegenJobStart>(`${project(projectId)}/codegen/audit`, {});

export const fetchActiveCodegenJob = async (projectId: string): Promise<CodegenJob | null> =>
  (await api.get<{ job: CodegenJob | null }>(`${jobsPath(projectId)}/active`)).job;

export const cancelCodegenJob = async (
  projectId: string,
  jobId: string,
): Promise<CodegenJob | null> =>
  (
    await api.post<{ job: CodegenJob | null }>(
      `${jobsPath(projectId)}/${jobId}/cancel`,
      {},
    )
  ).job;

export const isJobActive = (job: Pick<CodegenJob, "status"> | null | undefined): boolean =>
  job?.status === "queued" || job?.status === "running";

/** Rythme du suivi, raccourci par les tests. */
export const followTimings = {
  pollMs: 2_500,
  /** Onglet en arrière-plan : le travail continue côté serveur, inutile d'insister. */
  hiddenMs: 10_000,
  retryMs: [2_000, 4_000, 8_000, 15_000],
  giveUpMs: 10 * 60_000,
};

/** Attend ; un retour sur l'onglet ou de la connexion interrompt l'attente. */
const pause = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      window.removeEventListener("online", finish);
      document.removeEventListener("visibilitychange", onVisibility);
      resolve();
    };
    const onVisibility = (): void => {
      if (!document.hidden) finish();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish);
    window.addEventListener("online", finish);
    document.addEventListener("visibilitychange", onVisibility);
  });

export interface JobBatch {
  job: CodegenJob;
  events: CodegenEvent[];
  /** Position du premier événement du lot dans le travail. */
  offset: number;
}

/**
 * Suit un travail jusqu'à sa fin. Une coupure (réseau, redémarrage du serveur)
 * n'arrête pas le suivi : le travail, lui, continue côté serveur.
 * Renvoie `null` si le suivi a été abandonné par l'écran.
 */
export const followCodegenJob = async (
  projectId: string,
  jobId: string,
  options: {
    signal: AbortSignal;
    onBatch: (batch: JobBatch) => void | Promise<void>;
    /** Le serveur ne répond plus, puis répond de nouveau. */
    onConnection?: (online: boolean) => void;
  },
): Promise<CodegenJob | null> => {
  const { signal, onBatch, onConnection } = options;
  let after = 0;
  let failures = 0;
  let lostSince = 0;

  while (!signal.aborted) {
    let poll: CodegenJobPoll;
    try {
      poll = await api.get<CodegenJobPoll>(`${jobsPath(projectId)}/${jobId}?after=${after}`);
    } catch (err) {
      if (signal.aborted) return null;
      if (!isTemporaryError(err)) throw err;
      if (failures === 0) {
        lostSince = Date.now();
        onConnection?.(false);
      } else if (Date.now() - lostSince > followTimings.giveUpMs) {
        throw err;
      }
      const { retryMs } = followTimings;
      await pause(retryMs[Math.min(failures, retryMs.length - 1)], signal);
      failures += 1;
      continue;
    }
    if (signal.aborted) return null;
    if (failures > 0) {
      failures = 0;
      onConnection?.(true);
    }

    await onBatch({
      job: poll.job,
      events: poll.events,
      offset: poll.event_count - poll.events.length,
    });
    after = poll.event_count;
    if (!isJobActive(poll.job)) return poll.job;
    await pause(document.hidden ? followTimings.hiddenMs : followTimings.pollMs, signal);
  }
  return null;
};
