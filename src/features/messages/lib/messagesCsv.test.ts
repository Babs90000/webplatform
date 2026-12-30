import { describe, expect, it } from "vitest";
import type { SiteMessage } from "../services/messagesApi";
import { messagesToCsv } from "./messagesCsv";

const message = (values: Partial<SiteMessage>): SiteMessage => ({
  id: "1", project_id: "p1", name: "Zoé", email: "zoe@example.test", phone: null,
  message: "Bonjour", created_at: "2026-12-30T10:00:00Z", read_at: null, ...values,
});
const cells = (values: Partial<SiteMessage>): string => messagesToCsv([message(values)]).split("\r\n")[1];

describe("messagesToCsv", () => {
  it("s'ouvre dans Excel en français, accents et guillemets compris", () => {
    const csv = messagesToCsv([message({ message: 'Un "devis" ;\nmerci' })]);
    expect(csv.startsWith('\ufeff"Date";"Nom"')).toBe(true);
    expect(csv).toContain('"Zoé";"zoe@example.test";"";"Un ""devis"" ;\nmerci";"non"');
  });

  it("n'exécute pas une formule écrite par un visiteur", () => {
    for (const trap of ["=1+1", "+cmd|' /C calc'!A0", "-2+3", "@SUM(A1)", "\t=1", "\n=1"]) {
      expect(cells({ message: trap })).not.toContain(`;"${trap[0]}`);
      expect(messagesToCsv([message({ message: trap })])).toContain(`"'${trap}`);
    }
  });

  it("garde le zéro et l'indicatif des téléphones", () => {
    expect(cells({ phone: "0612345678" })).toContain('"06 12 34 56 78"');
    expect(cells({ phone: "+32 475 12 34 56" })).toContain('"+32 475 12 34 56"');
  });
});
