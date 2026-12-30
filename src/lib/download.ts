/** Enregistre un fichier créé par l'application sur l'ordinateur. */
export const downloadBlob = (blob: Blob, name: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Le navigateur lit l'adresse après le clic : la retirer aussitôt annule parfois l'envoi.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

/** « Fleurs & Cie » → « fleurs-cie ». */
export const fileSlug = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "site";
