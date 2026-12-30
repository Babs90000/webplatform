import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { projectFilesKey } from "@/features/codegen/hooks/useProjectFiles";
import { siteUpdatesApi, type FoundText } from "../../services/siteUpdatesApi";
import { ReplaceTextModal } from "./ReplaceTextModal";

vi.mock("../../services/siteUpdatesApi", () => ({
  siteUpdatesApi: { searchText: vi.fn(), replaceText: vi.fn() },
}));

const client = new QueryClient();
const onClose = vi.fn();
const search = (found: FoundText): void => {
  vi.mocked(siteUpdatesApi.searchText).mockResolvedValue(found);
  render(
    <QueryClientProvider client={client}>
      <ReplaceTextModal isOpen onClose={onClose} projectId="p1" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText(/Texte actuel/), { target: { value: "45 €" } });
  fireEvent.click(screen.getByRole("button", { name: "Chercher" }));
};

describe("ReplaceTextModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("montre les passages, puis remplace", async () => {
    const files = [{ path: "index.html", content: "49 €" }] as never;
    vi.mocked(siteUpdatesApi.replaceText).mockResolvedValue({ files, changed: 1 });
    search({ total: 3, pages: 2, examples: [{ path: "index.html", text: "Bouquet à 45 €" }], in_scripts: false });
    expect(await screen.findByText("Bouquet à 45 €")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Trouvé 3 fois sur 2 pages");
    fireEvent.change(screen.getByLabelText("Nouveau texte"), { target: { value: "49 €" } });
    fireEvent.click(screen.getByRole("button", { name: "Remplacer partout" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(siteUpdatesApi.replaceText).toHaveBeenCalledWith("p1", { from: "45 €", to: "49 €" });
    expect(client.getQueryData(projectFilesKey("p1"))).toBe(files);
  });

  it("demande une nouvelle recherche quand le texte change", async () => {
    search({ total: 1, pages: 1, examples: [], in_scripts: false });
    await screen.findByLabelText("Nouveau texte");
    fireEvent.change(screen.getByLabelText(/Texte actuel/), { target: { value: "46 €" } });
    expect(await screen.findByRole("button", { name: "Chercher" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Nouveau texte")).toBeNull();
  });

  it("explique quoi faire quand le texte est introuvable", async () => {
    search({ total: 0, pages: 0, examples: [], in_scripts: true });
    expect(await screen.findByText(/affiché par un script/)).toBeInTheDocument();
  });
});
