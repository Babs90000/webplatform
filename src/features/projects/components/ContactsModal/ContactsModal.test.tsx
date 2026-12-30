import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { projectFilesKey } from "@/features/codegen/hooks/useProjectFiles";
import { siteUpdatesApi, type SiteContacts } from "../../services/siteUpdatesApi";
import { ContactsModal } from "./ContactsModal";

vi.mock("../../services/siteUpdatesApi", () => ({
  siteUpdatesApi: { contacts: vi.fn(), changeContact: vi.fn() },
}));

const open = (contacts: SiteContacts): QueryClient => {
  vi.mocked(siteUpdatesApi.contacts).mockResolvedValue(contacts);
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ContactsModal isOpen onClose={vi.fn()} projectId="p1" />
    </QueryClientProvider>,
  );
  return client;
};

describe("ContactsModal", () => {
  it("remplace un numéro et met l'aperçu à jour", async () => {
    const files = [{ path: "index.html", content: "06 98 76 54 32" }] as never;
    vi.mocked(siteUpdatesApi.changeContact).mockResolvedValue({ files, changed: 1, messages_follow: false });
    const client = open({ phone: [{ value: "04 78 11 22 33", pages: 3 }], email: [] });
    expect(await screen.findByText("sur 3 pages")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remplacer partout" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Nouveau numéro"), { target: { value: "06 98 76 54 32" } });
    fireEvent.click(screen.getByRole("button", { name: "Remplacer partout" }));
    await waitFor(() => expect(client.getQueryData(projectFilesKey("p1"))).toBe(files));
    expect(siteUpdatesApi.changeContact).toHaveBeenCalledWith("p1", { kind: "phone", from: "04 78 11 22 33", to: "06 98 76 54 32" });
  });

  it("explique quoi faire quand le site n'a pas de coordonnées", async () => {
    open({ phone: [], email: [] });
    expect(await screen.findByText(/Aucun numéro ni aucune adresse/)).toBeInTheDocument();
  });
});
