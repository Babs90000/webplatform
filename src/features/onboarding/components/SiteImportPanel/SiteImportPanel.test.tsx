import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SiteImportPanel } from "./SiteImportPanel";
import { onboardingApi, type SiteImportResponse } from "../../services/onboardingApi";

const response: SiteImportResponse = {
  useful: true,
  answers: { business_name: "Plomberie Martin", contact_phone: "04 78 12 34 56", location: "Lyon" },
  site_import: {
    url: "https://plomberie-martin.fr/",
    ok: true,
    business_name: "Plomberie Martin",
    title: null,
    h1: null,
    tagline: "Plombier à Lyon",
    logo: null,
    brand_color: "#e85d04",
    brand_color_readable: { main: "#b44804", dark: "#512002" },
    font: null,
    photos: [],
    services: ["Dépannage fuite", "Salle de bain", "Chauffage"],
    phone: { display: "04 78 12 34 56", href: "+33478123456" },
    email: null,
    address: null,
    city: "Lyon",
    opening_hours: [],
    socials: [],
    rating: { value: 4.8, count: 57 },
    reviews: [],
  },
};

describe("SiteImportPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("invite à passer la question sans URL", () => {
    render(<SiteImportPanel url="" answers={{}} onApply={vi.fn()} />);
    expect(screen.getByText(/Pas encore de site/)).toBeInTheDocument();
  });

  it("analyse le site puis pré-remplit seulement les réponses vides", async () => {
    const spy = vi.spyOn(onboardingApi, "importSite").mockResolvedValue(response);
    const onApply = vi.fn();
    render(
      <SiteImportPanel
        url="plomberie-martin.fr"
        answers={{ website_url: "plomberie-martin.fr", business_name: "Martin & Fils" }}
        onApply={onApply}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Analyser mon site/ }));
    await waitFor(() => expect(screen.getByText(/éléments trouvés/)).toBeInTheDocument());
    expect(spy).toHaveBeenCalledWith("plomberie-martin.fr");
    expect(screen.getByText("Dépannage fuite")).toBeInTheDocument();
    expect(screen.getByText(/4,8\/5 sur 57 avis/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Utiliser ces informations/ }));
    const next = onApply.mock.calls[0][0] as Record<string, unknown>;
    expect(next.business_name).toBe("Martin & Fils");
    expect(next.contact_phone).toBe("04 78 12 34 56");
    expect(next.site_import).toEqual(response.site_import);
    expect(onApply.mock.calls[0][1]).toEqual(["contact_phone", "location"]);
    expect(screen.getByText(/Repris : téléphone, ville/)).toBeInTheDocument();
  });

  it("affiche l'erreur du serveur sans bloquer", async () => {
    const { ApiError } = await import("@/lib/api");
    vi.spyOn(onboardingApi, "importSite").mockRejectedValue(
      new ApiError(422, "Site introuvable — vérifiez l'adresse"),
    );
    render(<SiteImportPanel url="mauvais-site.fr" answers={{}} onApply={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Analyser mon site/ }));
    await waitFor(() =>
      expect(screen.getByText("Site introuvable — vérifiez l'adresse")).toBeInTheDocument(),
    );
  });
});
