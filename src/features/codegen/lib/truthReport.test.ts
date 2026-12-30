import { describe, expect, it } from "vitest";
import { summarizeTruthReport } from "./truthReport";

describe("summarizeTruthReport", () => {
  it("résume les corrections par type, sans doublon", () => {
    const r = summarizeTruthReport(
      [
        "index.html : numéro 0123456789 remplacé par le vrai",
        "contact.html : lien téléphone inventé retiré",
        "index.html : section de témoignages inventés retirée",
      ],
      [],
    );
    expect(r.fixes).toContain("faux numéro, faux avis");
    expect(r.warnings).toBeNull();
  });

  it("liste les chiffres à vérifier", () => {
    const r = summarizeTruthReport([], [
      "index.html : chiffre clé non fourni par le client « 500 clients »",
      "about.html : chiffre clé non fourni par le client « 500 clients »",
      "index.html : chiffre clé non fourni par le client « 15 ans d'expérience »",
    ]);
    expect(r.fixes).toBeNull();
    expect(r.warnings).toBe(
      "À vérifier : « 500 clients », « 15 ans d'expérience » ne viennent pas de vos réponses. Corrigez ou supprimez si c'est inexact.",
    );
  });
});
