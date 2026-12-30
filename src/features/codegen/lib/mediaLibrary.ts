import type { ProjectAsset } from "../services/codegenApi";

/** Préfixe des fichiers copiés depuis le site actuel du client (serveur : client-assets.ts). */
export const IMPORTED_PREFIX = "site-actuel_";

export const isImportedAsset = (a: ProjectAsset): boolean => a.filename.startsWith(IMPORTED_PREFIX);

/**
 * Images proposées dans « Remplacer une image » : vraies photos du site actuel d'abord,
 * puis les plus récentes ; seulement des images, sans doublon d'adresse.
 */
export const sortLibrary = (assets: ProjectAsset[], max = 24): ProjectAsset[] => {
  const seen = new Set<string>();
  return assets
    .filter((a) => {
      const isImage = a.mime_type ? a.mime_type.startsWith("image/") : /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(a.filename);
      if (!isImage || !a.public_url || seen.has(a.public_url)) return false;
      seen.add(a.public_url);
      return true;
    })
    .sort((a, b) => {
      const imported = Number(isImportedAsset(b)) - Number(isImportedAsset(a));
      if (imported !== 0) return imported;
      return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    })
    .slice(0, max);
};

/** Texte alternatif proposé à partir du nom de fichier (« site-actuel_salle-de-bain.jpg » → « salle de bain »). */
export const altFromFilename = (filename: string): string =>
  filename
    .replace(IMPORTED_PREFIX, "")
    .replace(/^\d{10,}_/, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\d{2,4}x\d{2,4}\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
