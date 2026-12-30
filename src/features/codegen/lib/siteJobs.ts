import { ApiError, errorMessage } from "@/lib/api";
import { toast } from "@/store/toast";
import {
  cancelCodegenJob,
  fetchActiveCodegenJob,
  followCodegenJob,
  isJobActive,
  startAuditJob,
  startEditJob,
  startGenerateJob,
  type CodegenEvent,
  type CodegenJob,
  type CodegenJobStart,
  type CodegenJobType,
  type QualityMode,
} from "../services/codegenApi";
import {
  nextId,
  useStudioStore,
  type EditRequest,
  type StudioJob,
} from "../store/studioStore";
import { AI_ASSISTANT_NAME } from "@/lib/branding";
import { describeOutcome } from "./jobOutcome";
import { advanceProgress, startProgress } from "./jobProgress";
import { summarizeTruthReport } from "./truthReport";

const cursorKey = (jobId: string): string => `wp-codegen-cursor-${jobId}`;

/** Événements déjà annoncés avant un rechargement de la page. */
const announcedCount = (jobId: string): number =>
  Number.parseInt(sessionStorage.getItem(cursorKey(jobId)) ?? "0", 10) || 0;

const BUSY_LABELS: Record<CodegenJobType, string> = {
  generate: "Une génération est en cours.",
  edit: "Une modification est en cours.",
  audit: "Une relecture est en cours.",
};

/** Texte envoyé à l'IA : la demande, puis l'image à utiliser. */
const instructionOf = ({ text, image }: EditRequest): string =>
  image
    ? `${text || "Utilise cette image dans le site."}\n\nImage importée (utilise cette URL exacte) : ${image}`
    : text;

/** Onglet en arrière-plan : son titre prévient que le travail est terminé. */
const flagTab = (text: string): void => {
  if (!document.hidden) return;
  const title = document.title;
  document.title = text;
  const restore = (): void => {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", restore);
    if (document.title === text) document.title = title;
  };
  document.addEventListener("visibilitychange", restore);
};

/**
 * Travaux d'IA d'un projet : lancement, suivi, annulation et file d'attente.
 * L'état vit dans le store du studio ; `syncFiles` recharge les fichiers du site.
 */
export const createSiteJobs = (projectId: string, syncFiles: () => Promise<unknown>) => {
  const store = useStudioStore;
  let follower: AbortController | null = null;
  let mounted = true;

  const isOpen = (): boolean => mounted && store.getState().studioProjectId === projectId;
  const isBusy = (): boolean => store.getState().job !== null;
  const setJob = (patch: Partial<StudioJob>): void => {
    store.setState((state) => (state.job ? { job: { ...state.job, ...patch } } : {}));
  };
  const refresh = async (): Promise<void> => {
    try {
      await syncFiles();
    } catch (err) {
      console.warn("[studio] fichiers non rechargés :", err);
    }
  };

  const announce = (event: CodegenEvent): void => {
    const { addChatMessage } = store.getState();
    if (event.type === "notice" && !/^Reprise\b/.test(event.message)) {
      addChatMessage({ role: "assistant", content: event.message, tone: "warning" });
    }
    if (event.type === "truth_report") {
      const { fixes, warnings } = summarizeTruthReport(event.fixes, event.warnings);
      if (fixes) addChatMessage({ role: "assistant", content: fixes });
      if (warnings) addChatMessage({ role: "assistant", content: warnings, tone: "warning" });
    }
  };

  const conclude = async (job: CodegenJob, request?: EditRequest): Promise<void> => {
    const outcome = describeOutcome(job);
    await refresh();
    sessionStorage.removeItem(cursorKey(job.id));
    if (!isOpen()) return;
    const done = outcome.kind === "done";
    const version = job.progress.version_id;
    store.getState().addChatMessage({
      role: "assistant",
      content: outcome.message,
      tone: outcome.kind === "failed" ? "error" : undefined,
      undo: done && outcome.changed && version ? version : undefined,
      retry: done ? undefined : job.type === "edit" ? request : job.type,
    });
    const score = job.result?.review_score;
    store.setState({
      statusMessage: done
        ? typeof score === "number"
          ? `Terminé · Qualité ${score}/100`
          : "Terminé"
        : outcome.kind === "cancelled"
          ? "Annulé"
          : "Échec",
    });
    if (outcome.kind === "failed") toast.error(outcome.message);
    else if (job.type !== "edit" && done) {
      toast.success(job.type === "generate" ? "Votre site est prêt." : "Relecture terminée.");
    }
    flagTab(done ? "✓ C'est prêt" : "Le travail s'est arrêté");
  };

  const follow = async (
    jobId: string,
    type: CodegenJobType,
    request?: EditRequest,
  ): Promise<void> => {
    const controller = new AbortController();
    follower?.abort();
    follower = controller;
    const announced = announcedCount(jobId);
    let progress = startProgress({ type });
    let started = false;
    store.setState({
      job: { id: jobId, type, progress, online: true, cancelling: false },
      statusMessage: "",
      expertScores: null,
    });

    try {
      const job = await followCodegenJob(projectId, jobId, {
        signal: controller.signal,
        onConnection: (online) => setJob({ online }),
        onBatch: async (batch) => {
          if (!isOpen()) return;
          if (!started) progress = startProgress(batch.job);
          started = true;
          let filesChanged = false;
          batch.events.forEach((event, index) => {
            progress = advanceProgress(progress, event);
            if (batch.offset + index < announced) return;
            if (event.type === "file_saved" || event.type === "site_saved") filesChanged = true;
            announce(event);
          });
          setJob({ progress });
          if (progress.scores) store.setState({ expertScores: progress.scores });
          sessionStorage.setItem(cursorKey(jobId), String(batch.offset + batch.events.length));
          if (filesChanged && isJobActive(batch.job)) await refresh();
        },
      });
      if (!job || controller.signal.aborted) return;
      await conclude(job, request ?? requestOf(job));
    } catch (err) {
      if (controller.signal.aborted) return;
      const message = errorMessage(err, "Le suivi du travail s'est interrompu.");
      store.setState({ statusMessage: "Suivi interrompu" });
      store.getState().addChatMessage({
        role: "assistant",
        tone: "error",
        content: `${message}\nLe travail continue peut-être : rechargez la page dans quelques minutes.`,
      });
    }
    if (follower !== controller) return;
    follower = null;
    store.setState({ job: null });
    sendNext();
  };

  /** Demande d'un travail lancé ailleurs (autre onglet, page rechargée). */
  const requestOf = (job: CodegenJob): EditRequest | undefined =>
    job.type === "edit" && job.instruction
      ? { id: nextId(), text: job.instruction, page: store.getState().previewPage }
      : undefined;

  const launch = async (
    type: CodegenJobType,
    start: () => Promise<CodegenJobStart>,
    request?: EditRequest,
  ): Promise<void> => {
    store.setState({
      job: { id: null, type, progress: startProgress({ type }), online: true, cancelling: false },
      statusMessage: "",
    });
    let jobId: string;
    try {
      jobId = (await start()).job_id;
    } catch (err) {
      if (!isOpen()) return;
      const active = err instanceof ApiError && err.code === "job_active" ? err.body : undefined;
      if (typeof active?.job_id === "string") {
        // Un autre onglet a lancé un travail : cette demande passe juste après.
        if (request) store.setState((state) => ({ queue: [request, ...state.queue] }));
        else toast.info(errorMessage(err, BUSY_LABELS[type]));
        await follow(active.job_id, (active.job_type as CodegenJobType | undefined) ?? type);
        return;
      }
      store.setState({ job: null, statusMessage: "Non lancé" });
      store.getState().addChatMessage({
        role: "assistant",
        tone: "error",
        content: errorMessage(err, `${AI_ASSISTANT_NAME} n'a pas pu démarrer. Réessayez.`),
        retry: request ?? (type === "edit" ? undefined : type),
        billing: err instanceof ApiError && err.status === 402,
      });
      return;
    }
    if (isOpen()) await follow(jobId, type, request);
  };

  const sendEdit = (request: EditRequest): Promise<void> => {
    store.getState().addChatMessage({
      role: "user",
      content: request.text,
      image: request.image,
    });
    return launch(
      "edit",
      () => startEditJob(projectId, instructionOf(request), request.page),
      request,
    );
  };

  function sendNext(): void {
    if (!isOpen() || isBusy()) return;
    const [request, ...queue] = store.getState().queue;
    if (!request) return;
    store.setState({ queue });
    void sendEdit(request);
  }

  const refuseWhileBusy = (): boolean => {
    const { job } = store.getState();
    if (job) toast.info(`${BUSY_LABELS[job.type]} Attendez sa fin ou annulez-la.`);
    return job !== null;
  };

  return {
    generate: async (options: { quality_mode?: QualityMode; style_override?: string }) => {
      if (refuseWhileBusy()) return;
      await launch("generate", () => startGenerateJob(projectId, options));
    },

    audit: async () => {
      if (refuseWhileBusy()) return;
      await launch("audit", () => startAuditJob(projectId));
    },

    /** Envoie une demande, ou la met en attente si un travail est en cours. */
    edit: async (input: { text: string; image?: string }) => {
      const request: EditRequest = {
        ...input,
        id: nextId(),
        page: store.getState().previewPage,
      };
      if (isBusy()) store.setState((state) => ({ queue: [...state.queue, request] }));
      else await sendEdit(request);
    },

    sendNext,

    /** Pendant l'écriture : retour au site d'avant. Pendant la relecture : fin immédiate. */
    cancel: async () => {
      const jobId = store.getState().job?.id;
      if (!jobId) return;
      setJob({ cancelling: true });
      try {
        await cancelCodegenJob(projectId, jobId);
      } catch (err) {
        setJob({ cancelling: false });
        toast.error(errorMessage(err, "Annulation impossible pour le moment."));
      }
    },

    /** Reprend le suivi d'un travail lancé avant l'ouverture de la page ou dans un autre onglet. */
    resume: async () => {
      mounted = true;
      if (isBusy()) return;
      let job: CodegenJob | null;
      try {
        job = await fetchActiveCodegenJob(projectId);
      } catch (err) {
        console.warn("[studio] travail en cours non vérifié :", err);
        return;
      }
      if (!isOpen() || isBusy()) return;
      if (job && isJobActive(job)) await follow(job.id, job.type, requestOf(job));
      else sendNext();
    },

    /** Arrête le suivi ; le travail continue côté serveur. */
    close: () => {
      follower?.abort();
      follower = null;
      if (isOpen()) store.setState({ job: null });
      mounted = false;
    },
  };
};

export type SiteJobs = ReturnType<typeof createSiteJobs>;
