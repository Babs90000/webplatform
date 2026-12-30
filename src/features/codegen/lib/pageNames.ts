/** Nom d'un fichier du site tel que le client le connaît. */
export const pageName = (path: string): string => {
  const lower = path.toLowerCase();
  if (lower.endsWith(".css")) return "Style";
  if (lower.endsWith(".js")) return "Animations";
  if (lower === "index.html") return "Accueil";
  if (/(?:^|\/)mentions-?legales\.html?$/.test(lower)) return "Mentions légales";
  const slug = lower.replace(/\.html?$/, "").replace(/\/index$/, "").split("/").pop() ?? lower;
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words ? `${words[0].toUpperCase()}${words.slice(1)}` : path;
};

/** Fichiers techniques ajoutés par la plateforme : le client n'a rien à y faire. */
export const isPlatformFile = (path: string): boolean =>
  /(?:^|\/)wp-nav-runtime\.(?:css|js)$/i.test(path);
