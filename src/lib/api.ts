/**
 * Client HTTP de l'API WebPlatform.
 * NEXT_PUBLIC_API_URL contient déjà /api/v1.
 */

import { clearAuthToken, getAuthToken, isAuthRoute } from "./authToken";

const BASE = process.env.NEXT_PUBLIC_API_URL!;

export class ApiError extends Error {
  constructor(
    /** 0 : le serveur n'a pas répondu. */
    public status: number,
    message: string,
    /** Code stable du serveur (« job_active », « ai_limit_reached »…). */
    public code?: string,
    /** Réponse complète, pour les erreurs qui portent des informations. */
    public body?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Message du serveur s'il y en a un, sinon celui prévu par l'écran. */
export const errorMessage = (err: unknown, fallback: string): string =>
  err instanceof ApiError && err.message ? err.message : fallback;

/** Coupure, redémarrage du serveur ou trop d'appels : réessayer a du sens. */
export const isTemporaryError = (err: unknown): boolean =>
  err instanceof ApiError &&
  (err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500);

const NETWORK_MESSAGE =
  "Connexion au serveur impossible. Vérifiez votre connexion, puis réessayez.";
const SERVER_MESSAGE = "Le serveur ne répond pas correctement. Réessayez dans un instant.";

const STATUS_MESSAGES: Record<number, string> = {
  401: "Votre session a expiré. Reconnectez-vous.",
  403: "Vous n'avez pas accès à cette action.",
  404: "Élément introuvable.",
  413: "Fichier trop volumineux.",
  429: "Trop de demandes à la suite. Patientez une minute.",
};

const toApiError = async (response: Response): Promise<ApiError> => {
  const fallback =
    STATUS_MESSAGES[response.status] ??
    (response.status >= 500 ? SERVER_MESSAGE : `Demande refusée (${response.status}).`);
  let body: Record<string, unknown> | undefined;
  try {
    const parsed: unknown = await response.json();
    if (typeof parsed === "object" && parsed !== null) body = parsed as Record<string, unknown>;
  } catch {
    // Page d'erreur du proxy, réponse vide : le code HTTP suffit.
  }
  const text = [body?.message, body?.error].find(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
  // « Route POST:/… not found » : la fonction n'existe pas encore sur le serveur.
  const message = text && !/^Route [A-Z]+:/.test(text) ? text : fallback;
  const code = typeof body?.code === "string" ? body.code : undefined;
  return new ApiError(response.status, message, code, body);
};

/** Retour à la connexion, puis à la page où se trouvait l'utilisateur. */
const leaveExpiredSession = (): void => {
  clearAuthToken();
  const { origin, pathname } = window.location;
  if (pathname.startsWith("/login")) return;
  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("reason", "session");
  loginUrl.searchParams.set("redirect", pathname);
  window.location.assign(loginUrl.toString());
};

export interface ApiRequestOptions extends RequestInit {
  token?: string;
}

/** Appel authentifié. Toute réponse en erreur devient une `ApiError` lisible. */
export const apiFetch = async (
  path: string,
  { token = getAuthToken(), headers, ...init }: ApiRequestOptions = {},
): Promise<Response> => {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
    });
  } catch (err) {
    if (init.signal?.aborted) throw err;
    throw new ApiError(0, NETWORK_MESSAGE, "network");
  }
  if (response.ok) return response;
  if (response.status === 401 && typeof window !== "undefined" && !isAuthRoute(path)) {
    leaveExpiredSession();
  }
  throw await toApiError(response);
};

const request = async <T>(path: string, options: ApiRequestOptions): Promise<T> => {
  const response = await apiFetch(path, options);
  return response.status === 204 ? (undefined as T) : (response.json() as Promise<T>);
};

export const api = {
  get: <T>(path: string, token?: string): Promise<T> =>
    request<T>(path, { method: "GET", token }),

  post: <T>(path: string, body: unknown, token?: string): Promise<T> =>
    request<T>(path, { method: "POST", body: JSON.stringify(body), token }),

  put: <T>(path: string, body: unknown, token?: string): Promise<T> =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body), token }),

  patch: <T>(path: string, body: unknown, token?: string): Promise<T> =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body), token }),

  delete: <T = void>(path: string, token?: string): Promise<T> =>
    request<T>(path, { method: "DELETE", token }),

  /** Envoi d'un fichier. */
  upload: <T>(path: string, form: FormData): Promise<T> =>
    request<T>(path, { method: "POST", body: form }),
};
