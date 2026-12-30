"use client";

import React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { authApi } from "@/features/auth/services/authApi";
import { errorMessage } from "@/lib/api";
import { AppNavbar } from "@/shared/components/AppNavbar";
import { Button } from "@/shared/components/Button";
import { ErrorMessage } from "@/shared/components/ErrorMessage";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import styles from "./PlatformSettings.module.css";
import { platformApi } from "./services/platformApi";

export const PlatformSettings: React.FC = () => {
  const { user } = useAuth();
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["platform-quota"],
    queryFn: platformApi.getQuota,
  });
  const passwordLink = useMutation({
    mutationFn: () => authApi.forgotPassword(user?.email ?? ""),
  });

  return (
    <div className={styles.page} data-testid="platform-settings-page">
      <AppNavbar />
      <main className={styles.container}>
        <h1 className={styles.title}>Paramètres</h1>

        <section className={styles.card} aria-labelledby="account-heading">
          <h2 id="account-heading" className={styles.cardTitle}>
            Mon compte
          </h2>
          <p className={styles.cardHint}>{user?.email}</p>
          {passwordLink.isSuccess ? (
            <p role="status" className={styles.cardHint}>
              Un lien pour choisir un nouveau mot de passe vient de vous être envoyé. Pensez à
              regarder dans les indésirables.
            </p>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={!user?.email}
              isLoading={passwordLink.isPending}
              onClick={() => passwordLink.mutate()}
            >
              Changer mon mot de passe
            </Button>
          )}
          {passwordLink.error && (
            <p role="alert" className={styles.error}>
              {errorMessage(passwordLink.error, "Le lien n'a pas pu être envoyé. Réessayez.")}
            </p>
          )}
        </section>

        <section className={styles.card} aria-labelledby="sites-heading">
          <h2 id="sites-heading" className={styles.cardTitle}>
            Mes sites
          </h2>
          {isLoading && <LoadingPanel variant="inline" message="Chargement…" />}
          {error && !data && (
            <ErrorMessage
              message={errorMessage(error, "Informations indisponibles. Réessayez.")}
              onRetry={() => void refetch()}
            />
          )}
          {data && (
            <p className={styles.cardHint}>
              {data.quota.sites_count} sur {data.quota.sites_limit} possible
              {data.quota.sites_limit > 1 ? "s" : ""}.{" "}
              {data.quota.can_create_site
                ? "Vous pouvez encore en créer."
                : "Pour en créer un autre, mettez un site à la corbeille."}
            </p>
          )}
          <Link href="/dashboard#billing" className={styles.navLink}>
            Voir mon abonnement
          </Link>
        </section>

        <section className={styles.card} aria-labelledby="team-heading">
          <h2 id="team-heading" className={styles.cardTitle}>
            Équipe
          </h2>
          <p className={styles.cardHint}>
            Donnez accès à vos sites à une autre personne, avec son propre compte.
          </p>
          <Link href="/settings/team" className={styles.navLink}>
            Gérer l&apos;équipe
          </Link>
        </section>
      </main>
    </div>
  );
};
