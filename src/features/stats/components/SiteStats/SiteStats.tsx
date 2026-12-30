"use client";

import React, { useState } from "react";
import { BarChart3 } from "lucide-react";
import { pageName } from "@/features/codegen/lib/pageNames";
import { errorMessage } from "@/lib/api";
import { EmptyState } from "@/shared/components/EmptyState";
import { ErrorMessage } from "@/shared/components/ErrorMessage";
import { Icon } from "@/shared/components/Icon";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { useSiteStats } from "../../hooks/useSiteStats";
import { sourceName, toBars, trendOf } from "../../lib/stats";
import type { StatsPeriod, StatsRow } from "../../services/statsApi";
import styles from "./SiteStats.module.css";
import { VisitsChart } from "./VisitsChart";

const PERIODS: Array<{ days: StatsPeriod; label: string }> = [
  { days: 7, label: "7 jours" },
  { days: 30, label: "30 jours" },
  { days: 84, label: "12 semaines" },
];

const Figure: React.FC<{ label: string; now: number; before: number }> = ({ label, now, before }) => {
  const trend = trendOf(now, before);
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd>
        <span className={styles.value}>{now.toLocaleString("fr-FR")}</span>
        {trend && (
          <span className={styles.trend} data-tone={trend.tone}>
            {trend.text} <span>par rapport à la période d&apos;avant</span>
          </span>
        )}
      </dd>
    </div>
  );
};

const Ranking: React.FC<{ title: string; unit: string; rows: StatsRow[] }> = ({ title, unit, rows }) => {
  const max = Math.max(1, ...rows.map((row) => row.total));
  return (
    <section className={styles.panel}>
      <h2>
        {title} <span>{unit}</span>
      </h2>
      <ol className={styles.ranking}>
        {rows.map((row) => (
          <li key={row.label}>
            <span className={styles.rowLabel}>{row.label}</span>
            <span className={styles.rowTotal}>{row.total.toLocaleString("fr-FR")}</span>
            <span className={styles.meter} aria-hidden="true">
              <span style={{ width: `${(row.total / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};

export const SiteStats: React.FC<{ projectId: string; isPublished: boolean }> = ({
  projectId,
  isPublished,
}) => {
  const [days, setDays] = useState<StatsPeriod>(30);
  const { data, isLoading, isPlaceholderData, error, refetch } = useSiteStats(projectId, days);

  if (isLoading) return <LoadingPanel variant="inline" message="Chargement des visites…" />;
  if (!data) {
    return (
      <ErrorMessage
        message={errorMessage(error, "Les visites ne se chargent pas. Réessayez.")}
        onRetry={() => void refetch()}
      />
    );
  }

  const isEmpty = data.totals.visits + data.totals.views + data.previous.views === 0;
  if (!data.available || (isEmpty && days === 30)) {
    return (
      <EmptyState
        icon={<Icon icon={BarChart3} size="lg" />}
        title={data.available ? "Pas encore de visite" : "Les visites ne sont pas encore comptées"}
        description={
          !data.available
            ? "Le comptage n'est pas encore activé sur la plateforme. Votre site fonctionne normalement."
            : isPublished
              ? "Partagez l'adresse de votre site : les visites apparaîtront ici en moins d'une minute."
              : "Les visites seront comptées dès que votre site sera en ligne."
        }
      />
    );
  }

  const bars = toBars(data.days);
  const devices = data.devices.mobile + data.devices.desktop;
  const mobileShare = devices ? Math.round((data.devices.mobile / devices) * 100) : null;

  return (
    <div className={styles.root} aria-busy={isPlaceholderData}>
      <div className={styles.periods} role="group" aria-label="Période">
        {PERIODS.map((period) => (
          <button
            key={period.days}
            type="button"
            aria-pressed={days === period.days}
            onClick={() => setDays(period.days)}
          >
            {period.label}
          </button>
        ))}
      </div>

      <dl className={styles.figures}>
        <Figure label="Visites" now={data.totals.visits} before={data.previous.visits} />
        <Figure label="Pages vues" now={data.totals.views} before={data.previous.views} />
        <Figure label="Messages reçus" now={data.totals.messages} before={data.previous.messages} />
      </dl>

      <section className={styles.panel}>
        <h2>Visites {data.days.length > 31 ? "par semaine" : "par jour"}</h2>
        <VisitsChart
          key={data.days.length}
          bars={bars}
          unit={data.days.length > 31 ? "semaine" : "jour"}
        />
        <details className={styles.table}>
          <summary>Voir les chiffres</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Période</th>
                <th scope="col">Visites</th>
                <th scope="col">Pages vues</th>
              </tr>
            </thead>
            <tbody>
              {[...bars].reverse().map((bar) => (
                <tr key={bar.start}>
                  <th scope="row">{bar.name}</th>
                  <td>{bar.visits.toLocaleString("fr-FR")}</td>
                  <td>{bar.views.toLocaleString("fr-FR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className={styles.columns}>
        {data.sources.length > 0 && (
          <Ranking
            title="D'où viennent vos visiteurs"
            unit="visites"
            rows={data.sources.map((row) => ({ ...row, label: sourceName(row.label) }))}
          />
        )}
        {data.pages.length > 0 && (
          <Ranking
            title="Pages les plus vues"
            unit="pages vues"
            rows={data.pages.map((row) => ({ ...row, label: pageName(row.label) }))}
          />
        )}
      </div>

      <p className={styles.note}>
        {mobileShare !== null && `${mobileShare} % des visites se font sur téléphone. `}
        Les visites sont comptées sans cookie et sans identifier personne : aucun bandeau à
        afficher sur votre site pour cela. Les robots connus sont ignorés.
      </p>
    </div>
  );
};
