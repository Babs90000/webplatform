import React, { useSyncExternalStore } from "react";

const noSubscription = (): (() => void) => () => {};

interface ClientOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/** Évite les mismatches d'hydratation (extensions, password managers). */
export const ClientOnly: React.FC<ClientOnlyProps> = ({
  children,
  fallback = null,
}) => {
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);

  if (!mounted) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};
