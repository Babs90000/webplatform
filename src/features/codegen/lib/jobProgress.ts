import type { CodegenEvent, CodegenJob } from "../services/codegenApi";
import type { ReviewExpertScores } from "./creativeCommittee";
import { pageName } from "./pageNames";

/** Avancement d'un travail d'IA, reconstruit à partir de ses événements. */
export interface JobProgress {
  type: CodegenJob["type"];
  /** Relecture demandée ou déclenchée par une modification importante. */
  reviewed: boolean;
  stage: Stage;
  /** Pages prévues par le plan. */
  pages: string[];
  written: string[];
  siteSaved: boolean;
  scores: ReviewExpertScores | null;
  message: string;
}

const STAGES = ["start", "plan", "write", "review", "polish", "end"] as const;
type Stage = (typeof STAGES)[number];

const START_MESSAGES: Record<CodegenJob["type"], string> = {
  generate: "Préparation de votre site…",
  edit: "Lecture de votre demande…",
  audit: "Préparation de la relecture…",
};

export const startProgress = (
  job: Pick<CodegenJob, "type"> & { progress?: CodegenJob["progress"] },
): JobProgress => ({
  type: job.type,
  reviewed: job.type === "audit" || job.progress?.quality_mode === "premium",
  stage: "start",
  pages: [],
  written: [],
  siteSaved: false,
  scores: null,
  message: START_MESSAGES[job.type],
});

const writingMessage = (path: string): string => {
  const lower = path.toLowerCase();
  if (lower.endsWith(".css")) return "Mise en forme du site…";
  if (lower.endsWith(".js")) return "Animations et menu…";
  return `Écriture de la page « ${pageName(path)} »…`;
};

export const advanceProgress = (current: JobProgress, event: CodegenEvent): JobProgress => {
  switch (event.type) {
    case "architect_start":
      return { ...current, stage: "plan", message: "Préparation du plan du site…" };
    case "architect_done": {
      const pages = event.plan.pages.map((page) => page.path);
      return {
        ...current,
        stage: "write",
        pages,
        message: pages.length > 1 ? `${pages.length} pages prévues…` : "Plan du site prêt…",
      };
    }
    case "codegen_start":
      return {
        ...current,
        stage: "write",
        message: current.type === "edit" ? "Modification en cours…" : current.message,
      };
    case "file_start":
      return { ...current, stage: "write", message: writingMessage(event.path) };
    case "file_saved":
      return current.written.includes(event.path)
        ? current
        : { ...current, written: [...current.written, event.path] };
    case "site_saved":
      return {
        ...current,
        siteSaved: true,
        stage: current.reviewed ? "review" : "end",
        message: "Votre site est enregistré.",
      };
    case "audit_start":
      return { ...current, reviewed: true, stage: "review", message: "Relecture par six experts…" };
    case "review_start":
      return {
        ...current,
        reviewed: true,
        // Une nouvelle relecture suit les finitions : l'avancement ne recule pas.
        stage: current.stage === "polish" ? "polish" : "review",
        message: event.round > 1 ? "Nouvelle relecture après finitions…" : "Relecture par six experts…",
      };
    case "review_done":
      return {
        ...current,
        scores: event.expert_scores,
        stage: event.pass ? "end" : "polish",
        message: event.pass
          ? `Qualité validée : ${event.score}/100`
          : `Note ${event.score}/100, finitions à venir…`,
      };
    case "polish_start":
      return {
        ...current,
        stage: "polish",
        message: `Finitions ${event.pass}/${event.max_passes}…`,
      };
    case "notice":
      return { ...current, message: event.message };
    default:
      return current;
  }
};

interface Step {
  label: string;
  weight: number;
  state: "done" | "current" | "pending";
}

const stepsOf = (progress: JobProgress): Step[] => {
  const rank = STAGES.indexOf(progress.stage);
  const at = (stage: Stage): Step["state"] => {
    const target = STAGES.indexOf(stage);
    if (rank > target) return "done";
    return rank === target ? "current" : "pending";
  };
  const review: Step[] = progress.reviewed
    ? [
        { label: "Relecture par six experts", weight: 15, state: at("review") },
        { label: "Finitions", weight: 20, state: at("polish") },
      ]
    : [];
  if (progress.type === "audit") return review;
  if (progress.type === "edit") {
    return [
      { label: "Lecture de votre demande", weight: 10, state: rank > 0 ? "done" : "current" },
      { label: "Modification du site", weight: 60, state: at("write") },
      ...review,
    ];
  }

  const written = new Set(progress.written.map((path) => path.toLowerCase()));
  const files = ["css/style.css", ...(progress.pages.length > 0 ? progress.pages : ["index.html"])];
  const writing = files.map((path): Step => {
    const done = at("write") === "done" || written.has(path.toLowerCase());
    return {
      label: path.endsWith(".css") ? "Mise en forme" : `Page « ${pageName(path)} »`,
      weight: 60 / files.length,
      state: done ? "done" : at("write"),
    };
  });
  const plan: Step = {
    label: "Plan du site",
    weight: 15,
    state: rank > STAGES.indexOf("plan") ? "done" : "current",
  };
  return [plan, ...writing, ...review];
};

export interface ProgressView {
  percent: number;
  message: string;
  done: string[];
  pending: string[];
}

/** Ce que l'écran affiche. 100 % n'apparaît qu'une fois le travail terminé. */
export const describeProgress = (progress: JobProgress): ProgressView => {
  const steps = stepsOf(progress);
  const total = steps.reduce((sum, step) => sum + step.weight, 0) || 1;
  const reached = steps.reduce(
    (sum, step) => sum + (step.state === "done" ? step.weight : 0),
    0,
  );
  const current = steps.find((step) => step.state === "current");
  const labels = (state: "done" | "other"): string[] =>
    steps.filter((step) => (step.state === "done") === (state === "done")).map((step) => step.label);
  return {
    percent: Math.min(97, Math.round(((reached + (current?.weight ?? 0) * 0.35) / total) * 100)),
    message: progress.message,
    done: labels("done"),
    pending: labels("other"),
  };
};
