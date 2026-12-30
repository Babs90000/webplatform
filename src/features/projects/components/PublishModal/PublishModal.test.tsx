import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { publicationApi, type Publication } from "../../services/publicationApi";
import { PublishModal } from "./PublishModal";

vi.mock("../../services/publicationApi", () => ({
  publicationApi: { get: vi.fn(), publish: vi.fn(), unpublish: vi.fn(), openShare: vi.fn(), closeShare: vi.fn() },
}));
const server = vi.mocked(publicationApi);

const offline: Publication = {
  status: "offline",
  url: null,
  subdomain: null,
  suggested_subdomain: "alice-fleurs",
  base_host: "exemple.test",
  custom_domain: null,
  addresses: [],
  dns: [],
  published_at: null,
  has_changes: false,
  missing_images: 0,
  share: null,
};
const online: Publication = {
  ...offline,
  status: "online",
  url: "https://alice-fleurs.exemple.test/",
  subdomain: "alice-fleurs",
  published_at: "2026-01-01T10:00:00Z",
};

const open = (props: { unsavedFiles?: number } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PublishModal isOpen onClose={() => undefined} projectId="p1" {...props} />
    </QueryClientProvider>,
  );

describe("PublishModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("propose une adresse et met le site en ligne", async () => {
    server.get.mockResolvedValue(offline);
    server.publish.mockResolvedValue(online);
    open();
    const address = await screen.findByLabelText("Adresse gratuite");
    expect(address).toHaveValue("alice-fleurs");
    fireEvent.change(address, { target: { value: "Été à Lyon" } });
    expect(address).toHaveValue("ete-a-lyon");
    fireEvent.click(screen.getByRole("button", { name: "Mettre en ligne" }));
    expect(await screen.findByText(/Votre site est en ligne depuis/)).toBeInTheDocument();
    expect(server.publish).toHaveBeenCalledWith("p1", { subdomain: "ete-a-lyon", custom_domain: "" });
  });

  it("explique un refus sans fermer la fenêtre", async () => {
    server.get.mockResolvedValue(offline);
    server.publish.mockRejectedValue(new ApiError(409, "Cette adresse est déjà prise."));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Mettre en ligne" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Cette adresse est déjà prise.");
  });

  it("signale les changements pas encore en ligne et le code non enregistré", async () => {
    server.get.mockResolvedValue({ ...online, has_changes: true });
    server.publish.mockResolvedValue(online);
    open({ unsavedFiles: 2 });
    expect(await screen.findByText(/2 fichiers modifiés/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mettre à jour" }));
    expect(await screen.findByText("La version en ligne est à jour.")).toBeInTheDocument();
    expect(server.publish).toHaveBeenCalledWith("p1", {});
  });

  it("ne propose un QR code que pour une adresse définitive", async () => {
    const address = { url: "https://alice-fleurs.exemple.test/", message: "" };
    server.get.mockResolvedValue({ ...online, addresses: [{ ...address, kind: "direct", state: "active" }] });
    const first = open();
    await screen.findByText(/Votre site est en ligne/);
    expect(screen.queryByText("QR code à imprimer")).toBeNull();
    first.unmount();

    server.get.mockResolvedValue({ ...online, addresses: [{ ...address, kind: "subdomain", state: "active" }] });
    open();
    expect(await screen.findByLabelText("QR code vers alice-fleurs.exemple.test")).toBeInTheDocument();
  });

  it("demande confirmation avant de retirer le site", async () => {
    server.get.mockResolvedValue(online);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Retirer le site du web" }));
    expect(server.unpublish).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Retirer" })).toBeInTheDocument();
  });
});
