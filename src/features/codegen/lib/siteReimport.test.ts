import { describe, expect, it } from "vitest";
import type { SiteImport } from "@/features/onboarding/services/onboardingApi";
import { briefSiteUrl, describeReimport } from "./siteReimport";

const site = (over: Partial<SiteImport> = {}): SiteImport =>
  ({
    url: "https://exemple.fr/",
    ok: true,
    logo: "https://exemple.fr/logo.png",
    brand_color: "#1a5fb4",
    font: null,
    photos: ["a.jpg", "b.jpg"],
    services: [],
    phone: null,
    email: null,
    address: null,
    opening_hours: [],
    rating: null,
    reviews: [],
    socials: [],
    ...over,
  }) as unknown as SiteImport;

describe("briefSiteUrl", () => {
  it("lit l'adresse du site dans les réponses du brief", () => {
    expect(briefSiteUrl({ base_answers: { website_url: " https://exemple.fr " } })).toBe(
      "https://exemple.fr",
    );
  });

  it("renvoie une chaîne vide sans brief exploitable", () => {
    expect(briefSiteUrl(null)).toBe("");
    expect(briefSiteUrl({ text: "brief" })).toBe("");
    expect(briefSiteUrl({ base_answers: { website_url: 42 } })).toBe("");
  });
});

describe("describeReimport", () => {
  it("compte les éléments et liste les champs complétés", () => {
    expect(describeReimport(site(), ["contact_phone", "address"])).toBe(
      "4 éléments retrouvés sur votre site — réponses complétées : téléphone, adresse. Vos prochaines générations utiliseront ces vraies données.",
    );
  });

  it("accorde au singulier et omet la liste vide", () => {
    expect(describeReimport(site({ logo: null, brand_color: null, photos: ["a.jpg"] }), [])).toBe(
      "1 élément retrouvé sur votre site. Vos prochaines générations utiliseront ces vraies données.",
    );
  });
});
