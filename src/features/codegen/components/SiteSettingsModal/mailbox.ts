import type { ProjectSettings, ProjectSmtpSettingsInput } from "@/types";

/** Boîte mail du client, utilisée pour lui envoyer les messages de son formulaire. */
export type MailProvider = "gmail" | "microsoft" | "other";

export interface Mailbox {
  provider: MailProvider;
  address: string;
  password: string;
  /** Seulement pour « autre » : les deux premiers ont un serveur connu. */
  host: string;
  port: number;
  /** Seulement s'il diffère de l'adresse. */
  login: string;
}

const SERVERS: Record<Exclude<MailProvider, "other">, string> = {
  gmail: "smtp.gmail.com",
  microsoft: "smtp.office365.com",
};

export const PROVIDERS: Record<MailProvider, { label: string; steps: string[]; help?: { label: string; url: string } }> = {
  gmail: {
    label: "Gmail",
    steps: [
      "Activez la validation en deux étapes de votre compte Google, si ce n'est pas fait.",
      "Créez un « mot de passe d'application » nommé WebPlatform.",
      "Collez ici ses 16 lettres. Votre mot de passe habituel ne fonctionnera pas.",
    ],
    help: { label: "Créer un mot de passe d'application", url: "https://myaccount.google.com/apppasswords" },
  },
  microsoft: {
    label: "Outlook",
    steps: [
      "Activez la validation en deux étapes de votre compte Microsoft.",
      "Créez un « mot de passe d'application » dans les options de sécurité avancées, puis collez-le ici.",
      "Microsoft refuse cette connexion sur certains comptes. Dans ce cas, utilisez une autre boîte.",
    ],
    help: { label: "Ouvrir la sécurité du compte Microsoft", url: "https://account.microsoft.com/security" },
  },
  other: {
    label: "Autre",
    steps: [
      "Pour une adresse à votre nom de domaine (OVH, IONOS, Infomaniak…).",
      "Votre hébergeur indique le « serveur SMTP » dans l'aide de votre boîte mail.",
    ],
  },
};

/** « "Fleurs" <a@b.fr> » → « a@b.fr ». */
const bareAddress = (value: string): string => /<([^<>]+)>/.exec(value)?.[1] ?? value;

export const savedMailbox = (settings: ProjectSettings): Mailbox => {
  const host = settings.smtp_host ?? "";
  const known = (["gmail", "microsoft"] as const).find((name) => SERVERS[name] === host);
  const login = settings.smtp_user ?? "";
  const address = bareAddress(settings.smtp_from || login);
  return {
    provider: known ?? (host ? "other" : "gmail"),
    address,
    password: "",
    host: known ? "" : host,
    port: settings.smtp_port ?? 587,
    login: login === address ? "" : login,
  };
};

export const mailboxSettings = (
  box: Mailbox,
): Omit<ProjectSmtpSettingsInput, "contact_email" | "clear_smtp"> => {
  const isOther = box.provider === "other";
  const port = isOther ? box.port : 587;
  const address = box.address.trim();
  // Google affiche son mot de passe d'application par groupes de quatre lettres.
  const password = isOther ? box.password.trim() : box.password.replace(/\s+/g, "");
  return {
    smtp_host: box.provider === "other" ? box.host.trim() : SERVERS[box.provider],
    smtp_port: port,
    smtp_secure: port === 465,
    smtp_user: (isOther && box.login.trim()) || address,
    smtp_from: address,
    ...(password ? { smtp_pass: password } : {}),
  };
};
