import React, { useId, useState } from "react";
import { Button } from "@/shared/components/Button";
import type { Publication, PublishAddresses } from "../../services/publicationApi";
import styles from "./PublishModal.module.css";

interface AddressFormProps {
  publication: Publication;
  submitLabel: string;
  isPending: boolean;
  onSubmit: (addresses: PublishAddresses) => void;
}

/** « Mon Site » devient « mon-site » pendant la saisie. */
const cleanSubdomain = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");

export const AddressForm: React.FC<AddressFormProps> = ({
  publication,
  submitLabel,
  isPending,
  onSubmit,
}) => {
  const id = useId();
  const [subdomain, setSubdomain] = useState(
    publication.subdomain ?? publication.suggested_subdomain ?? "",
  );
  const [domain, setDomain] = useState(publication.custom_domain ?? "");
  const [withDomain, setWithDomain] = useState(Boolean(publication.custom_domain));

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ subdomain, custom_domain: withDomain ? domain.trim() : "" });
      }}
    >
      <label className={styles.label} htmlFor={`${id}-subdomain`}>
        Adresse gratuite
      </label>
      <div className={styles.address}>
        <input
          id={`${id}-subdomain`}
          className={styles.input}
          value={subdomain}
          onChange={(event) => setSubdomain(cleanSubdomain(event.target.value))}
          placeholder="mon-entreprise"
          maxLength={63}
          autoComplete="off"
          spellCheck={false}
        />
        <span className={styles.suffix}>.{publication.base_host}</span>
      </div>

      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={withDomain}
          onChange={(event) => setWithDomain(event.target.checked)}
        />
        J&apos;ai mon propre nom de domaine
      </label>
      {withDomain && (
        <>
          <input
            className={styles.input}
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            placeholder="www.mon-entreprise.fr"
            aria-label="Nom de domaine"
            aria-describedby={`${id}-domain-help`}
            autoComplete="off"
            spellCheck={false}
          />
          <p id={`${id}-domain-help`} className={styles.help}>
            Les réglages à faire chez le vendeur du domaine s&apos;affichent juste après. En
            attendant, votre site répond à son adresse gratuite.
          </p>
        </>
      )}

      <Button
        type="submit"
        variant="cta"
        isLoading={isPending}
        disabled={!subdomain || (withDomain && !domain.trim())}
      >
        {isPending ? "Mise en ligne…" : submitLabel}
      </Button>
    </form>
  );
};
