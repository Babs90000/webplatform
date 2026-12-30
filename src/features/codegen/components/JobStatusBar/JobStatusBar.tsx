import React from "react";
import { LoadingDots } from "@/shared/components/LoadingDots";
import { describeProgress, type ProgressView } from "../../lib/jobProgress";
import type { StudioJob } from "../../store/studioStore";
import styles from "./JobStatusBar.module.css";

interface JobView extends ProgressView {
  reviewing: boolean;
}

/** Avancement tel qu'il s'affiche, coupures de connexion comprises. */
export const jobView = (job: StudioJob): JobView => {
  const view = describeProgress(job.progress);
  const { stage } = job.progress;
  const message = job.cancelling
    ? "Arrêt en cours…"
    : job.online
      ? view.message
      : "Connexion perdue. Le travail continue, nouvelle tentative…";
  return { ...view, message, reviewing: stage === "review" || stage === "polish" };
};

interface JobCancelButtonProps {
  job: StudioJob;
  onCancel?: () => void;
}

export const JobCancelButton: React.FC<JobCancelButtonProps> = ({ job, onCancel }) => {
  if (!onCancel || !job.id) return null;
  const { siteSaved } = job.progress;
  return (
    <button
      type="button"
      className={styles.cancel}
      onClick={onCancel}
      disabled={job.cancelling}
      title={
        siteSaved
          ? "Votre site est enregistré : arrêter les finitions"
          : "Le site reviendra à son état précédent"
      }
    >
      {siteSaved ? "Terminer maintenant" : "Annuler"}
    </button>
  );
};

/** Barre discrète : le client continue de parcourir son site pendant le travail. */
export const JobStatusBar: React.FC<JobCancelButtonProps> = ({ job, onCancel }) => {
  const view = jobView(job);
  return (
    <div className={styles.bar} role="status" aria-live="polite" data-testid="studio-job-bar">
      <div className={styles.fill} style={{ width: `${view.percent}%` }} aria-hidden="true" />
      <LoadingDots size="sm" label={view.message} />
      <span className={styles.message}>{view.message}</span>
      <span className={styles.percent}>{view.percent} %</span>
      <JobCancelButton job={job} onCancel={onCancel} />
    </div>
  );
};
