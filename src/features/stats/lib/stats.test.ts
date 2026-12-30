import { describe, expect, it } from "vitest";
import { scaleTop, toBars, trendOf } from "./stats";

const days = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    day: new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10),
    views: 2,
    visits: 1,
  }));

describe("statistiques", () => {
  it("regroupe par semaine au-delà d'un mois, sans perdre de visite", () => {
    expect(toBars(days(30))).toHaveLength(30);
    const weeks = toBars(days(84));
    expect(weeks).toHaveLength(12);
    expect(weeks.every((bar) => bar.visits === 7 && bar.views === 14)).toBe(true);
    expect(weeks[0].name).toBe("Semaine du 1 octobre");
  });

  it("choisit une échelle ronde, jamais plus basse que le maximum", () => {
    expect([0, 3, 5, 11, 87, 100, 101, 950].map(scaleTop)).toEqual([4, 4, 6, 20, 100, 100, 200, 1000]);
    for (let max = 1; max < 3000; max += 7) expect(scaleTop(max)).toBeGreaterThanOrEqual(max);
  });

  it("n'annonce pas de pourcentage trompeur sur de petits nombres", () => {
    expect(trendOf(5, 0)).toBeNull();
    expect(trendOf(3, 1)).toEqual({ text: "+2", tone: "up" });
    expect(trendOf(50, 100)).toEqual({ text: "−50 %", tone: "down" });
    expect(trendOf(4, 4)?.tone).toBe("same");
  });
});
