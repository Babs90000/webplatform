import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { projectsApi } from "@/features/projects/services/projectsApi";
import { ApiError } from "@/lib/api";
import type { ProjectSettings } from "@/types";
import { mailboxSettings, savedMailbox } from "./mailbox";
import { SiteSettingsModal } from "./SiteSettingsModal";

vi.mock("@/features/projects/services/projectsApi", () => ({
  projectsApi: { updateSettings: vi.fn(), testSmtp: vi.fn(), reimportSite: vi.fn() },
}));

const onClose = vi.fn();
const open = (settings: ProjectSettings | null): void => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SiteSettingsModal isOpen onClose={onClose} projectId="p1" initialSettings={settings} />
    </QueryClientProvider>,
  );
};
const type = (label: string | RegExp, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

describe("boîte mail", () => {
  it("retrouve la boîte enregistrée et la rend à l'identique", () => {
    const gmail = { smtp_host: "smtp.gmail.com", smtp_port: 587, smtp_user: "a@gmail.com", smtp_from: '"Fleurs" <a@gmail.com>' };
    expect(savedMailbox(gmail)).toMatchObject({ provider: "gmail", address: "a@gmail.com", host: "", login: "" });
    const ovh = { smtp_host: "ssl0.ovh.net", smtp_port: 465, smtp_user: "compte", smtp_from: "contact@fleurs.fr" };
    expect(mailboxSettings(savedMailbox(ovh))).toEqual({ ...ovh, smtp_secure: true });
  });

  it("retire les espaces du mot de passe d'application de Google", () => {
    const box = { ...savedMailbox({}), address: " a@gmail.com ", password: "abcd efgh ijkl mnop" };
    expect(mailboxSettings(box)).toEqual({
      smtp_host: "smtp.gmail.com", smtp_port: 587, smtp_secure: false,
      smtp_user: "a@gmail.com", smtp_from: "a@gmail.com", smtp_pass: "abcdefghijklmnop",
    });
    expect(mailboxSettings({ ...box, provider: "other", host: "h", password: "a b" }).smtp_pass).toBe("a b");
  });
});

describe("SiteSettingsModal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("n'envoie que l'adresse quand la boîte mail n'a pas été touchée", async () => {
    vi.mocked(projectsApi.updateSettings).mockResolvedValue({} as never);
    open({ smtp_configured: true, smtp_host: "smtp.gmail.com", smtp_user: "a@gmail.com" });
    expect(screen.getByText("Boîte mail reliée : a@gmail.com")).toBeInTheDocument();
    type(/Recevoir les messages/, "b@fleurs.fr");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(projectsApi.updateSettings).toHaveBeenCalledWith("p1", { contact_email: "b@fleurs.fr" });
    expect(projectsApi.testSmtp).not.toHaveBeenCalled();
  });

  it("n'enregistre pas une boîte mail qui refuse la connexion", async () => {
    vi.mocked(projectsApi.testSmtp).mockRejectedValue(new ApiError(400, "Identifiant ou mot de passe SMTP refusé"));
    open(null);
    fireEvent.click(screen.getByRole("button", { name: "Relier ma boîte mail" }));
    const save = screen.getByRole("button", { name: "Vérifier et enregistrer" });
    expect(save).toBeDisabled();
    type("Adresse de cette boîte mail", "a@gmail.com");
    type("Mot de passe d'application", "abcd");
    fireEvent.click(save);
    expect(await screen.findByRole("alert")).toHaveTextContent("mot de passe SMTP refusé");
    expect(projectsApi.updateSettings).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
