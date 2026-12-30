import { describe, expect, it } from "vitest";
import { altFromFilename, sortLibrary } from "./mediaLibrary";

describe("sortLibrary", () => {
  it("met les photos du site actuel en premier, puis les plus récentes, sans doublon", () => {
    const out = sortLibrary([
      { id: "1", filename: "1700000000_logo.png", public_url: "u1", mime_type: "image/png", created_at: "2026-12-20" },
      { id: "2", filename: "site-actuel_chantier.jpg", public_url: "u2", mime_type: "image/jpeg", created_at: "2026-12-01" },
      { id: "3", filename: "notes.pdf", public_url: "u3", mime_type: "application/pdf", created_at: "2026-12-22" },
      { id: "4", filename: "photo.webp", public_url: "u4", mime_type: "image/webp", created_at: "2026-12-23" },
      { id: "5", filename: "copie.webp", public_url: "u4", mime_type: "image/webp", created_at: "2026-12-24" },
    ]);
    expect(out.map((a) => a.id)).toEqual(["2", "4", "1"]);
  });
});

describe("altFromFilename", () => {
  it("propose un texte lisible", () => {
    expect(altFromFilename("site-actuel_salle-de-bain_1200x800.jpg")).toBe("salle de bain");
    expect(altFromFilename("1734567890123_Façade_atelier.png")).toBe("Façade atelier");
  });
});
