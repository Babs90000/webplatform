import React, { useId, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ApiError, errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { CopyButton } from "@/shared/components/CopyButton";
import { Input } from "@/shared/components/Input";
import { toast } from "@/store/toast";
import { publicationKey } from "../../hooks/usePublication";
import { publicationApi } from "../../services/publicationApi";
import { visibilityApi, type SearchVerification } from "../../services/visibilityApi";
import form from "../LegalModal/LegalModal.module.css";
import styles from "./VisibilityModal.module.css";

interface VerificationFormProps {
  projectId: string;
  initial: SearchVerification;
}

export const VerificationForm: React.FC<VerificationFormProps> = ({ projectId, initial }) => {
  const id = useId();
  const [google, setGoogle] = useState(initial.google ?? "");
  const [bing, setBing] = useState(initial.bing ?? "");
  const publication = useQuery({
    queryKey: publicationKey(projectId),
    queryFn: () => publicationApi.get(projectId),
  });
  const save = useMutation({
    mutationFn: () => visibilityApi.saveVerification(projectId, { google, bing }),
    onSuccess: ({ verification }) => {
      setGoogle(verification.google ?? "");
      setBing(verification.bing ?? "");
      toast.success(
        verification.google || verification.bing
          ? "Code enregistré. Attendez deux minutes, puis cliquez sur « Vérifier » chez Google."
          : "Codes retirés du site.",
      );
    },
  });
  const wrongField = save.error instanceof ApiError ? save.error.body?.field : undefined;
  const site = publication.data;
  // Déclarer l'adresse provisoire ferait perdre ce travail au passage à la définitive.
  const siteUrl =
    site?.addresses.find((address) => address.kind !== "direct" && address.state === "active")?.url ??
    null;

  return (
    <form
      className={form.form}
      aria-labelledby={`${id}-title`}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <h3 id={`${id}-title`} className={styles.heading}>
        Déclarer le site à Google
      </h3>
      {site && !siteUrl && (
        <p className={styles.notice}>
          {site.status === "offline"
            ? "Publiez d'abord le site : Google doit pouvoir l'ouvrir."
            : "Votre site n'a pour l'instant qu'une adresse provisoire. Attendez que votre nom de domaine fonctionne avant de le déclarer à Google."}
        </p>
      )}
      <ol className={styles.steps}>
        <li>
          Ouvrez{" "}
          <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">
            Google Search Console
          </a>
          , un service gratuit, et choisissez « Préfixe de l&apos;URL ».
          {siteUrl && (
            <span className={styles.copy}>
              <code>{siteUrl}</code>
              <CopyButton value={siteUrl} what="l'adresse du site" />
            </span>
          )}
        </li>
        <li>Choisissez la méthode « Balise HTML », copiez la balise et collez-la ici.</li>
        <li>
          Une fois le site vérifié, ouvrez « Sitemaps » et envoyez <code>sitemap.xml</code>.
        </li>
      </ol>
      <Input
        id={`${id}-google`}
        label="Balise ou code de Google"
        value={google}
        maxLength={500}
        autoComplete="off"
        spellCheck={false}
        placeholder={'<meta name="google-site-verification" content="…" />'}
        error={wrongField === "google" ? save.error?.message : undefined}
        onChange={(event) => setGoogle(event.target.value)}
      />
      <Input
        id={`${id}-bing`}
        label="Balise ou code de Bing (facultatif)"
        value={bing}
        maxLength={500}
        autoComplete="off"
        spellCheck={false}
        placeholder={'<meta name="msvalidate.01" content="…" />'}
        error={wrongField === "bing" ? save.error?.message : undefined}
        onChange={(event) => setBing(event.target.value)}
      />
      {save.error && !wrongField && (
        <p role="alert" className={form.error}>
          {errorMessage(save.error, "Enregistrement impossible. Réessayez.")}
        </p>
      )}
      <div className={form.actions}>
        <Button type="submit" size="sm" isLoading={save.isPending}>
          Enregistrer les codes
        </Button>
      </div>
    </form>
  );
};
