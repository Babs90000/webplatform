import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SiteReimportSection } from "./SiteReimportSection";
import { projectsApi } from "@/features/projects/services/projectsApi";
import type { SiteImport } from "@/features/onboarding/services/onboardingApi";

const siteImport: SiteImport = {
  url: "https://plomberie-martin.fr/",
  ok: true,
  business_name: "Plomberie Martin",
  title: null,
  h1: null,
  tagline: null,
  logo: "https://plomberie-martin.fr/logo.png",
  brand_color: "#e85d04",
  brand_color_readable: { main: "#b44804", dark: "#512002" },
  font: null,
  photos: ["https://plomberie-martin.fr/a.jpg"],
  services: [],
  phone: { display: "04 78 12 34 56", href: "+33478123456" },
  email: null,
  address: null,
  city: "Lyon",
  opening_hours: [],
  socials: [],
  rating: null,
  reviews: [],
};

describe("SiteReimportSection", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("réimporte le site connu et confirme les champs complétés", async () => {
    const spy = vi
      .spyOn(projectsApi, "reimportSite")
      .mockResolvedValue({ site_import: siteImport, filled: ["contact_phone"] });
    const onImported = vi.fn();
    render(
      <SiteReimportSection
        projectId="p1"
        initialUrl="plomberie-martin.fr"
        onImported={onImported}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Réimporter mon site/ }));
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    expect(spy).toHaveBeenCalledWith("p1", "plomberie-martin.fr");
    expect(screen.getByRole("status")).toHaveTextContent(
      "4 éléments retrouvés sur votre site — réponses complétées : téléphone",
    );
    expect(screen.getByDisplayValue("https://plomberie-martin.fr/")).toBeInTheDocument();
    expect(onImported).toHaveBeenCalledTimes(1);
  });

  it("désactive le bouton sans adresse et affiche l'erreur du serveur", async () => {
    const { ApiError } = await import("@/lib/api");
    vi.spyOn(projectsApi, "reimportSite").mockRejectedValue(
      new ApiError(422, "Site introuvable — vérifiez l'adresse"),
    );
    render(<SiteReimportSection projectId="p1" />);
    const button = screen.getByRole("button", { name: /Réimporter mon site/ });
    expect(button).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("https://www.mon-entreprise.fr"), {
      target: { value: "mauvais-site.fr" },
    });
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Site introuvable — vérifiez l'adresse"),
    );
  });
});
