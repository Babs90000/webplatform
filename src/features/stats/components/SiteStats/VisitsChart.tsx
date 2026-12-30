"use client";

import React, { useState } from "react";
import { plural, scaleTop, type StatsBar } from "../../lib/stats";
import styles from "./SiteStats.module.css";

const TICKS = 5;

/** Visites par jour ou par semaine. Souris, doigt et flèches du clavier. */
export const VisitsChart: React.FC<{ bars: StatsBar[]; unit: string }> = ({ bars, unit }) => {
  const [active, setActive] = useState<number | null>(null);
  const top = scaleTop(Math.max(0, ...bars.map((bar) => bar.visits)));
  const step = Math.max(1, Math.ceil(bars.length / TICKS));
  const shown = active === null ? null : bars[active];

  const move = (event: React.KeyboardEvent): void => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    setActive((index) => Math.min(bars.length - 1, Math.max(0, (index ?? bars.length - 1) + delta)));
  };

  return (
    <div className={styles.chart}>
      <div className={styles.scale} aria-hidden="true">
        {[top, top / 2, 0].map((value) => (
          <span key={value}>{value.toLocaleString("fr-FR")}</span>
        ))}
      </div>
      <div
        className={styles.plot}
        role="img"
        tabIndex={0}
        aria-label={`Visites par ${unit}. Détail dans le tableau ci-dessous.`}
        onKeyDown={move}
        onFocus={() => setActive((index) => index ?? bars.length - 1)}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        {bars.map((bar, index) => (
          <div
            key={bar.start}
            className={styles.slot}
            data-active={index === active}
            onPointerEnter={() => setActive(index)}
            onPointerDown={() => setActive(index)}
          >
            {bar.visits > 0 && (
              <span className={styles.bar} style={{ height: `${(bar.visits / top) * 100}%` }} />
            )}
          </div>
        ))}
        {shown && active !== null && (
          <div
            className={styles.tooltip}
            style={{ left: `clamp(5.5rem, ${((active + 0.5) / bars.length) * 100}%, calc(100% - 5.5rem))` }}
          >
            <strong>{plural(shown.visits, "visite")}</strong>
            <span>{plural(shown.views, "page vue", "pages vues")}</span>
            <span>{shown.name}</span>
          </div>
        )}
      </div>
      <div className={styles.ticks} aria-hidden="true">
        {bars.map((bar, index) => (
          <span key={bar.start}>{index % step === 0 && <i>{bar.tick}</i>}</span>
        ))}
      </div>
    </div>
  );
};
