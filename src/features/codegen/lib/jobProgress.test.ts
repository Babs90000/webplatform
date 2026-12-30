import { describe, expect, it } from "vitest";
import type { CodegenEvent, CodegenJob } from "../services/codegenApi";
import { describeOutcome } from "./jobOutcome";
import { advanceProgress, describeProgress, startProgress } from "./jobProgress";

const events = [
  { type: "architect_start" },
  { type: "architect_done", plan: { pages: [{ path: "index.html" }, { path: "contact.html" }] } },
  { type: "file_start", path: "css/style.css" },
  { type: "file_saved", path: "css/style.css" },
  { type: "file_start", path: "index.html" },
  { type: "file_saved", path: "index.html" },
  { type: "file_saved", path: "contact.html" },
  { type: "site_saved" },
  { type: "review_start", round: 1 },
  { type: "review_done", score: 70, pass: false, expert_scores: {} },
  { type: "polish_start", pass: 1, max_passes: 2 },
  { type: "review_start", round: 2 },
] as unknown as CodegenEvent[];

describe("avancement", () => {
  it("ne recule jamais et n'annonce pas 100 % avant la fin", () => {
    let progress = startProgress({ type: "generate", progress: { quality_mode: "premium" } });
    const percents = events.map((event) => {
      progress = advanceProgress(progress, event);
      return describeProgress(progress).percent;
    });
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
    expect(percents[percents.length - 1]).toBeLessThan(100);
    expect(describeProgress(progress).done).toContain("Page « Accueil »");
  });
});

describe("résultat", () => {
  const job = (values: Partial<CodegenJob>): CodegenJob =>
    ({ id: "j", type: "edit", status: "completed", ...values }) as CodegenJob;

  it("dit ce qui a changé", () => {
    const outcome = describeOutcome(
      job({ result: { changed_paths: ["index.html", "contact.html"], note: "Bouton agrandi." } } as never),
    );
    expect(outcome.changed).toBe(true);
    expect(outcome.message).toBe("Bouton agrandi.\nModifié : accueil et contact.");
  });

  it("ne prétend pas avoir modifié le site pour une simple réponse", () => {
    const outcome = describeOutcome(job({ result: { note: "Trois pages." } } as never));
    expect(outcome).toEqual({ kind: "done", message: "Trois pages.", changed: false });
  });

  it("distingue l'annulation de l'échec", () => {
    const cancelled = job({ status: "failed", error: "Annulé.", result: { cancelled: true } } as never);
    expect(describeOutcome(cancelled).kind).toBe("cancelled");
    expect(describeOutcome(job({ status: "failed" } as never)).kind).toBe("failed");
  });
});
