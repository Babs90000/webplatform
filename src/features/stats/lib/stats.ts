import type { StatsDay } from "../services/statsApi";

export interface StatsBar {
  /** Premier jour représenté (AAAA-MM-JJ). */
  start: string;
  /** Texte sous la barre. */
  tick: string;
  /** Nom complet, pour l'infobulle et le tableau. */
  name: string;
  visits: number;
  views: number;
}

const format = (day: string, options: Intl.DateTimeFormatOptions): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("fr-FR", { ...options, timeZone: "UTC" });

/** Une barre par jour, ou par semaine au-delà d'un mois. */
export const toBars = (days: StatsDay[]): StatsBar[] => {
  const size = days.length > 31 ? 7 : 1;
  const bars: StatsBar[] = [];
  for (let i = 0; i < days.length; i += size) {
    const group = days.slice(i, i + size);
    const start = group[0].day;
    bars.push({
      start,
      tick: format(start, { day: "numeric", month: "short" }),
      name:
        size === 1
          ? format(start, { weekday: "long", day: "numeric", month: "long" })
          : `Semaine du ${format(start, { day: "numeric", month: "long" })}`,
      visits: group.reduce((sum, day) => sum + day.visits, 0),
      views: group.reduce((sum, day) => sum + day.views, 0),
    });
  }
  return bars;
};

/** Haut de l'échelle : un nombre rond, pair, au moins égal au maximum. */
export const scaleTop = (max: number): number => {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((step) => step * power).find((top) => top >= max && top % 2 === 0) ?? 10 * power;
};

export interface Trend {
  text: string;
  tone: "up" | "down" | "same";
}

/** Évolution par rapport à la période précédente, en mots. */
export const trendOf = (now: number, before: number): Trend | null => {
  if (before === 0) return null;
  if (now === before) return { text: "stable", tone: "same" };
  // Un pourcentage sur deux ou trois visites ne veut rien dire.
  const gap = now - before;
  const sign = gap > 0 ? "+" : "−";
  const text =
    before < 10 ? `${sign}${Math.abs(gap)}` : `${sign}${Math.max(1, Math.round((Math.abs(gap) / before) * 100))} %`;
  return { text, tone: gap > 0 ? "up" : "down" };
};

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count.toLocaleString("fr-FR")} ${count > 1 ? many : one}`;

const SOURCE_NAMES: Record<string, string> = {
  direct: "Accès direct (adresse saisie, favori)",
  autres: "Autres sites",
};
export const sourceName = (label: string): string => SOURCE_NAMES[label] ?? label;
