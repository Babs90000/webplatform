/** Style choisi dans l'assistant, gardé par projet pour les générations suivantes. */
const keyOf = (projectId: string): string => `wp-style-${projectId}`;

export const rememberStyle = (projectId: string, style: string): void =>
  localStorage.setItem(keyOf(projectId), style);

export const chosenStyle = (projectId: string): string | undefined =>
  localStorage.getItem(keyOf(projectId)) ?? undefined;
