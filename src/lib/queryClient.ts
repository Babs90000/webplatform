import { QueryClient } from "@tanstack/react-query";

const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 2 * 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });

let browserClient: QueryClient | undefined;

/**
 * Un cache par page préparée sur le serveur, un seul dans le navigateur.
 * Ne jamais le créer au niveau d'un module : le serveur le partagerait entre tous les visiteurs.
 */
export const getQueryClient = (): QueryClient => {
  if (typeof window === "undefined") return createQueryClient();
  browserClient ??= createQueryClient();
  return browserClient;
};
