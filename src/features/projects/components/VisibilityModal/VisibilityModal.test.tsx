import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { publicationApi } from "../../services/publicationApi";
import { visibilityApi } from "../../services/visibilityApi";
import { VisibilityModal } from "./VisibilityModal";

vi.mock("../../services/visibilityApi", () => ({
  visibilityApi: { get: vi.fn(), saveVerification: vi.fn(), saveOldAddresses: vi.fn(), scan: vi.fn() },
}));
vi.mock("../../services/publicationApi", () => ({ publicationApi: { get: vi.fn() } }));

const open = async (): Promise<void> => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VisibilityModal isOpen onClose={vi.fn()} projectId="p1" />
    </QueryClientProvider>,
  );
  await screen.findByText("Garder vos anciennes adresses");
};

describe("VisibilityModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(publicationApi.get).mockResolvedValue({ status: "offline", url: null, addresses: [] } as never);
    vi.mocked(visibilityApi.get).mockResolvedValue({
      verification: {},
      old_addresses: [{ from: "joindre", to: "contact.html" }, { from: "vieux", to: "disparue.html" }],
      retired: [{ from: "tarifs", to: null }],
      pages: [{ path: "index.html", title: "Fleurs" }, { path: "contact.html", title: "Contact" }],
      previous_site_url: "https://ancien.test",
    });
  });

  it("propose les pages de l'ancien site et n'enregistre que les lignes choisies", async () => {
    vi.mocked(visibilityApi.scan).mockResolvedValue({
      total: 3,
      found: [{ from: "joindre", to: "contact.html" }, { from: "accueil.php", to: "index.html" }],
    });
    vi.mocked(visibilityApi.saveOldAddresses).mockResolvedValue({ old_addresses: [] });
    await open();
    expect(screen.getByLabelText("Adresse de l'ancien site")).toHaveValue("https://ancien.test");
    fireEvent.click(screen.getByRole("button", { name: "Trouver ses pages" }));
    await waitFor(() => expect(screen.getAllByLabelText("Ancienne adresse")).toHaveLength(4));
    expect(screen.getByLabelText("Page qui remplace /vieux")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Page qui remplace /tarifs"), { target: { value: "index.html" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les redirections" }));
    await waitFor(() =>
      expect(visibilityApi.saveOldAddresses).toHaveBeenCalledWith("p1", [
        { from: "/joindre", to: "contact.html" },
        { from: "/tarifs", to: "index.html" },
        { from: "/accueil.php", to: "index.html" },
      ]),
    );
  });

  it("montre l'erreur sous le bon champ", async () => {
    vi.mocked(visibilityApi.saveVerification).mockRejectedValue(
      new ApiError(400, "Code non reconnu.", undefined, { field: "google" }),
    );
    await open();
    const field = screen.getByLabelText("Balise ou code de Google");
    fireEvent.change(field, { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les codes" }));
    await waitFor(() => expect(field).toHaveAccessibleDescription("Code non reconnu."));
  });
});
