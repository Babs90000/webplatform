import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import * as codegenApi from "../services/codegenApi";
import type { CodegenJob } from "../services/codegenApi";
import { useStudioStore } from "../store/studioStore";
import { createSiteJobs } from "./siteJobs";

vi.mock("../services/codegenApi", async (original) => ({
  ...(await original<typeof codegenApi>()),
  startEditJob: vi.fn(),
  startGenerateJob: vi.fn(),
  followCodegenJob: vi.fn(),
  fetchActiveCodegenJob: vi.fn(),
  cancelCodegenJob: vi.fn(),
}));
const server = vi.mocked(codegenApi);

const finished = (id: string, values: Partial<CodegenJob> = {}): CodegenJob =>
  ({
    id,
    type: "edit",
    status: "completed",
    progress: { version_id: `avant-${id}` },
    result: { changed_paths: ["index.html"] },
    ...values,
  }) as unknown as CodegenJob;

const state = () => useStudioStore.getState();
const texts = (): string[] => state().chatMessages.map((message) => message.content);

describe("travaux du studio", () => {
  const syncFiles = vi.fn(async () => undefined);
  let jobs: ReturnType<typeof createSiteJobs>;

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    useStudioStore.setState({
      studioProjectId: "p1",
      job: null,
      queue: [],
      chatMessages: [],
      previewPage: "index.html",
    });
    jobs = createSiteJobs("p1", syncFiles);
    server.startEditJob.mockImplementation(async (_project, instruction) => ({
      job_id: instruction,
      status: "queued",
      resumed: false,
    }) as never);
    server.followCodegenJob.mockImplementation(async (_project, id) => finished(id));
  });
  afterEach(() => jobs.close());

  it("envoie une demande et propose de revenir à la version d'avant", async () => {
    await jobs.edit({ text: "Agrandis le titre" });
    expect(server.startEditJob).toHaveBeenCalledWith("p1", "Agrandis le titre", "index.html");
    expect(texts()).toEqual(["Agrandis le titre", "Modifié : accueil."]);
    expect(state().chatMessages[1].undo).toBe("avant-Agrandis le titre");
    expect(state().job).toBeNull();
    expect(syncFiles).toHaveBeenCalled();
  });

  it("garde la demande suivante et l'envoie à la fin", async () => {
    let finish: (job: CodegenJob) => void = () => undefined;
    server.followCodegenJob.mockImplementationOnce(
      (_project, id) => new Promise((resolve) => (finish = () => resolve(finished(id)))),
    );
    const first = jobs.edit({ text: "Un" });
    await vi.waitFor(() => expect(server.followCodegenJob).toHaveBeenCalled());
    await jobs.edit({ text: "Deux" });
    expect(state().queue.map((request) => request.text)).toEqual(["Deux"]);
    expect(server.startEditJob).toHaveBeenCalledTimes(1);

    finish(finished("Un"));
    await first;
    await vi.waitFor(() => expect(texts()).toHaveLength(4));
    expect(texts()[2]).toBe("Deux");
    expect(state().queue).toEqual([]);
  });

  it("propose de réessayer après un échec", async () => {
    server.followCodegenJob.mockImplementationOnce(async (_project, id) =>
      finished(id, { status: "failed", error: "Service indisponible.", result: null }),
    );
    await jobs.edit({ text: "Un" });
    const last = state().chatMessages[1];
    expect(last).toMatchObject({ tone: "error", content: "Service indisponible." });
    expect(last.retry).toMatchObject({ text: "Un" });
    expect(last.undo).toBeUndefined();
  });

  it("suit le travail d'un autre onglet, puis passe la demande", async () => {
    server.startEditJob.mockRejectedValueOnce(
      new ApiError(409, "Occupé", "job_active", { code: "job_active", job_id: "autre", job_type: "generate" }),
    );
    await jobs.edit({ text: "Un" });
    await vi.waitFor(() => expect(server.startEditJob).toHaveBeenCalledTimes(2));
    expect(server.followCodegenJob.mock.calls[0][1]).toBe("autre");
  });

  it("mène à l'abonnement quand la limite est atteinte", async () => {
    server.startEditJob.mockRejectedValueOnce(
      new ApiError(402, "Limite atteinte.", "ai_limit_reached"),
    );
    await jobs.edit({ text: "Un" });
    expect(state().chatMessages[1]).toMatchObject({ billing: true, content: "Limite atteinte." });
    expect(state().job).toBeNull();
  });

  it("ne lance pas deux générations", async () => {
    useStudioStore.setState({ job: { type: "edit" } as never });
    await jobs.generate({});
    expect(server.startGenerateJob).not.toHaveBeenCalled();
  });
});
