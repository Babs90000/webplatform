import type { SiteMessage } from "../services/messagesApi";

const HEADERS = ["Date", "Nom", "E-mail", "Téléphone", "Message", "Lu"];

/**
 * Une cellule qui commence par « = », « + », « - » ou « @ » serait lue comme une formule
 * par Excel. Le texte vient d'un inconnu : une apostrophe le garde en simple texte.
 */
const cell = (value: string): string => {
  const isPhone = /^\+[\d\s().-]+$/.test(value);
  const safe = /^[\s]*[=+\-@]/.test(value) && !isPhone ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Sans espaces, Excel lirait un nombre et retirerait le zéro du début. */
const readablePhone = (phone: string): string =>
  /^0\d{9}$/.test(phone) ? phone.replace(/(\d{2})(?=\d)/g, "$1 ") : phone;

const localDate = (iso: string): string =>
  new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

/** Tableau qu'Excel en français ouvre sans réglage : points-virgules et accents reconnus. */
export const messagesToCsv = (messages: SiteMessage[]): string => {
  const rows = messages.map((message) => [
    localDate(message.created_at),
    message.name,
    message.email,
    readablePhone(message.phone ?? ""),
    message.message,
    message.read_at ? "oui" : "non",
  ]);
  return `\ufeff${[HEADERS, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
};
