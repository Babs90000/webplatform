"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import styles from "./Toast.module.css";
import { Icon } from "@/shared/components/Icon";
import { Toast as ToastType, useToastStore } from "@/store/toast";

interface ToastProps {
  toast: ToastType;
}

/** Le temps de lire : une erreur explique souvent quoi faire. */
const readingTime = ({ type, message }: ToastType): number =>
  Math.min(15_000, (type === "error" ? 5_000 : 3_000) + message.length * 50);

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  const removeToast = useToastStore((s) => s.removeToast);
  const [isRemoving, setIsRemoving] = useState(false);
  const duration = toast.duration ?? readingTime(toast);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsRemoving(true);
      setTimeout(() => removeToast(toast.id), 200);
    }, duration);

    return () => clearTimeout(timer);
  }, [toast.id, duration, removeToast]);

  const handleClose = (): void => {
    setIsRemoving(true);
    setTimeout(() => removeToast(toast.id), 200);
  };

  const handleAction = (): void => {
    toast.action?.onClick();
    handleClose();
  };

  const statusIcon =
    toast.type === "success"
      ? CheckCircle2
      : toast.type === "error"
        ? AlertCircle
        : Info;

  return (
    <div
      className={`${styles.toast} ${styles[toast.type]} ${
        isRemoving ? styles.removing : ""
      }`}
      role={toast.type === "error" ? "alert" : "status"}
    >
      <div className={styles.icon}>
        <Icon icon={statusIcon} size="md" />
      </div>

      <div className={styles.message}>{toast.message}</div>

      {toast.action && (
        <button type="button" className={styles.action} onClick={handleAction}>
          {toast.action.label}
        </button>
      )}

      <button onClick={handleClose} className={styles.close} aria-label="Fermer">
        <Icon icon={X} size="sm" />
      </button>

      <div className={styles.progress}>
        <div
          className={styles.progressBar}
          style={{ animationDuration: `${duration}ms` }}
        />
      </div>
    </div>
  );
};
