"use client";

import React, { useEffect } from "react";
import styles from "./status.module.css";

interface ErrorPageProps {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}

const ErrorPage: React.FC<ErrorPageProps> = ({ error, unstable_retry }) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={styles.page}>
      <h1>Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p>Votre travail enregistré n&apos;est pas touché. Réessayez, ou rechargez la page.</p>
      <button type="button" className={styles.action} onClick={() => unstable_retry()}>
        Réessayer
      </button>
    </main>
  );
};

export default ErrorPage;
