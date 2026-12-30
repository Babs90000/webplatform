import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { siteUpdatesApi, type AnnouncementState } from "../../services/siteUpdatesApi";
import { AnnouncementModal } from "./AnnouncementModal";

vi.mock("../../services/siteUpdatesApi", () => ({
  siteUpdatesApi: { announcement: vi.fn(), saveAnnouncement: vi.fn() },
}));

const open = (state: AnnouncementState, isPublished = true) => {
  vi.mocked(siteUpdatesApi.announcement).mockResolvedValue(state);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AnnouncementModal isOpen onClose={onClose} projectId="p1" isPublished={isPublished} />
    </QueryClientProvider>,
  );
  return onClose;
};

describe("AnnouncementModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enregistre une annonce datée", async () => {
    vi.mocked(siteUpdatesApi.saveAnnouncement).mockResolvedValue({ announcement: { text: "Congés" }, running: true });
    const onClose = open({ announcement: null, running: false });
    fireEvent.change(await screen.findByLabelText("Votre annonce"), { target: { value: "Congés" } });
    fireEvent.change(screen.getByLabelText(/Dernier jour/), { target: { value: "2027-08-15" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(siteUpdatesApi.saveAnnouncement).toHaveBeenCalledWith("p1", { text: "Congés", from: "", until: "2027-08-15" });
  });

  it("dit où en est l'annonce et permet de la retirer", async () => {
    vi.mocked(siteUpdatesApi.saveAnnouncement).mockResolvedValue({ announcement: null, running: false });
    const onClose = open({ announcement: { text: "Congés", until: "2027-08-15" }, running: true });
    expect(await screen.findByText("Affichée en ce moment, jusqu'au 15 août 2027 compris.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retirer l'annonce" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(siteUpdatesApi.saveAnnouncement).toHaveBeenCalledWith("p1", { text: "" });
  });

  it("montre l'erreur à côté du champ concerné", async () => {
    vi.mocked(siteUpdatesApi.saveAnnouncement).mockRejectedValue(
      new ApiError(400, "Cette date est déjà passée.", undefined, { field: "until" }),
    );
    open({ announcement: { text: "Congés", from: "2999-01-01" }, running: false });
    expect(await screen.findByText(/Prévue à partir du 1 janvier 2999/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Cette date est déjà passée.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Dernier jour/)).toHaveAttribute("aria-invalid", "true");
  });
});
