import { describe, expect, it } from "vitest";
import { applySiteImport, countFindings } from "./siteImport";
import type { SiteImport } from "../services/onboardingApi";

const site: SiteImport = {
  url: "https://plomberie-martin.fr/",
  ok: true,
  business_name: "Plomberie Martin",
  title: null,
  h1: null,
  tagline: "Plombier à Lyon",
  logo: "https://plomberie-martin.fr/logo.png",
  brand_color: "#e85d04",
  brand_color_readable: { main: "#b44804", dark: "#512002" },
  font: "Montserrat",
  photos: ["https://plomberie-martin.fr/a.jpg", "https://plomberie-martin.fr/b.jpg"],
  services: ["Dépannage", "Salle de bain", "Chauffage"],
  phone: { display: "04 78 12 34 56", href: "+33478123456" },
  email: null,
  address: "12 rue Garibaldi, 69003 Lyon",
  city: "Lyon",
  opening_hours: [],
  socials: [],
  rating: { value: 4.8, count: 57 },
  reviews: [{ text: "Travail propre et rapide, je recommande.", author: "Julie M.", rating: 5 }],
};

describe("applySiteImport", () => {
  it("fills only empty answers and keeps the client's own answers", () => {
    const { answers, filled } = applySiteImport(
      { business_name: "Martin & Fils", location: "  " },
      { business_name: "Plomberie Martin", location: "Lyon", contact_phone: "04 78 12 34 56" },
      site,
    );
    expect(answers.business_name).toBe("Martin & Fils");
    expect(answers.location).toBe("Lyon");
    expect(answers.contact_phone).toBe("04 78 12 34 56");
    expect(answers.site_import).toBe(site);
    expect(filled).toEqual(["location", "contact_phone"]);
  });

  it("ignores empty prefill values", () => {
    const { filled } = applySiteImport({}, { tagline: "" }, site);
    expect(filled).toEqual([]);
  });
});

describe("countFindings", () => {
  it("counts every real element found", () => {
    // logo, couleur, police, téléphone, adresse, note = 6 ; + 2 photos + 3 prestations + 1 avis
    expect(countFindings(site)).toBe(12);
  });
});
