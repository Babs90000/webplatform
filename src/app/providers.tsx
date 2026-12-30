"use client";

import React, { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth";
import { AUTH_EXPIRED_EVENT } from "@/lib/authToken";
import { getQueryClient } from "@/lib/queryClient";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";

const AuthHydrator: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    // Réinitialise l'état (sans re-nettoyer le stockage : clearAuthToken l'a
    // déjà fait avant d'émettre l'évènement) — évite toute boucle de logout.
    const syncExpiredSession = (): void => {
      useAuthStore.setState({ token: null, user: null });
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, syncExpiredSession);

    // Hydratation depuis localStorage (source unique).
    useAuthStore.getState().hydrate();

    // Déconnexion ou changement de compte : les données du compte précédent sont oubliées.
    const stopWatching = useAuthStore.subscribe(({ user }, { user: previous }) => {
      if (previous && (previous.id !== user?.id || previous.tenant_id !== user.tenant_id)) {
        getQueryClient().clear();
      }
    });

    return () => {
      stopWatching();
      window.removeEventListener(AUTH_EXPIRED_EVENT, syncExpiredSession);
    };
  }, []);

  return <>{children}</>;
};

export const Providers: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = getQueryClient();

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthHydrator>{children}</AuthHydrator>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};
