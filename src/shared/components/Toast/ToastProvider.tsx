"use client";

import React from "react";
import styles from "./Toast.module.css";
import { useToastStore } from "@/store/toast";
import { Toast } from "./Toast";

/** Au-delà, la pile cacherait la page ; le téléphone n'en montre qu'une. */
const MAX_SHOWN = 3;

export const ToastProvider: React.FC = () => {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div className={styles.provider}>
      {toasts.slice(-MAX_SHOWN).map((t) => (
        <Toast key={t.id} toast={t} />
      ))}
    </div>
  );
};
