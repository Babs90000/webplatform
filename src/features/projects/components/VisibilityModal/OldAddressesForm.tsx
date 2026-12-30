import React, { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { Icon } from "@/shared/components/Icon";
import { Input } from "@/shared/components/Input";
import { toast } from "@/store/toast";
import { visibilityApi, type SuggestedAddress, type Visibility } from "../../services/visibilityApi";
import form from "../LegalModal/LegalModal.module.css";
import styles from "./VisibilityModal.module.css";

interface Row {
  id: number;
  from: string;
  /** Vide : pas de redirection. */
  to: string;
}

let lastId = 0;
const nextId = (): number => (lastId += 1);

interface OldAddressesFormProps {
  projectId: string;
  initial: Visibility;
}

export const OldAddressesForm: React.FC<OldAddressesFormProps> = ({ projectId, initial }) => {
  const id = useId();
  const { pages, retired } = initial;
  const toRow = ({ from, to }: SuggestedAddress): Row => ({
    id: nextId(),
    from: `/${from}`,
    // La page choisie a pu être retirée du site depuis.
    to: pages.some((page) => page.path === to) ? (to ?? "") : "",
  });
  const [rows, setRows] = useState<Row[]>(() => [...initial.old_addresses, ...retired].map(toRow));
  const [url, setUrl] = useState(initial.previous_site_url);

  const scan = useMutation({
    mutationFn: () => visibilityApi.scan(projectId, url),
    onSuccess: ({ total, found }) => {
      const known = new Set(rows.map((row) => row.from));
      const added = found.map(toRow).filter((row) => !known.has(row.from));
      setRows([...rows, ...added]);
      toast.success(
        added.length > 0
          ? `${added.length} ancienne${added.length > 1 ? "s" : ""} adresse${added.length > 1 ? "s" : ""} trouvée${added.length > 1 ? "s" : ""}. Vérifiez les pages proposées, puis enregistrez.`
          : total > 0
            ? "Toutes les pages trouvées existent déjà sur votre site ou dans la liste."
            : "Aucune autre page trouvée sur ce site.",
      );
    },
  });
  const save = useMutation({
    mutationFn: () =>
      visibilityApi.saveOldAddresses(
        projectId,
        rows.filter((row) => row.from.trim() && row.to).map(({ from, to }) => ({ from, to })),
      ),
    onSuccess: ({ old_addresses }) => {
      const count = old_addresses.length;
      toast.success(
        count > 0
          ? `${count} redirection${count > 1 ? "s" : ""} enregistrée${count > 1 ? "s" : ""}, sans republier.`
          : "Aucune redirection sur le site.",
      );
    },
  });
  const change = (rowId: number, values: Partial<Row>): void =>
    setRows(rows.map((row) => (row.id === rowId ? { ...row, ...values } : row)));

  return (
    <section className={form.form} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className={styles.heading}>
        Garder vos anciennes adresses
      </h3>
      <p className={form.intro}>
        Vous remplacez un site existant ? Google et vos anciens liens mènent encore à ses pages.
        Associez chacune à une page du nouveau site pour ne perdre aucun visiteur. Cela agit dès que
        votre nom de domaine mène à ce site.
      </p>
      <form
        className={styles.scan}
        onSubmit={(event) => {
          event.preventDefault();
          scan.mutate();
        }}
      >
        <Input
          id={`${id}-url`}
          label="Adresse de l'ancien site"
          value={url}
          maxLength={500}
          inputMode="url"
          placeholder="www.mon-ancien-site.fr"
          onChange={(event) => setUrl(event.target.value)}
        />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          isLoading={scan.isPending}
          disabled={url.trim().length < 3}
        >
          Trouver ses pages
        </Button>
      </form>
      {scan.error && (
        <p role="alert" className={form.error}>
          {errorMessage(scan.error, "Lecture impossible. Réessayez.")}
        </p>
      )}
      {rows.length > 0 && (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.id} className={styles.row}>
              <input
                className={styles.field}
                aria-label="Ancienne adresse"
                value={row.from}
                maxLength={500}
                placeholder="/ancienne-page"
                onChange={(event) => change(row.id, { from: event.target.value })}
              />
              <span aria-hidden="true">→</span>
              <select
                className={styles.field}
                aria-label={`Page qui remplace ${row.from || "cette adresse"}`}
                value={row.to}
                onChange={(event) => change(row.id, { to: event.target.value })}
              >
                <option value="">Ne pas rediriger</option>
                {pages.map((page) => (
                  <option key={page.path} value={page.path}>
                    {page.path === "index.html" ? "Accueil" : page.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Retirer ${row.from || "cette ligne"}`}
                onClick={() => setRows(rows.filter((other) => other.id !== row.id))}
              >
                <Icon icon={X} size="sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {save.error && (
        <p role="alert" className={form.error}>
          {errorMessage(save.error, "Enregistrement impossible. Réessayez.")}
        </p>
      )}
      <div className={form.actions}>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setRows([...rows, { id: nextId(), from: "", to: "" }])}
        >
          Ajouter une adresse
        </Button>
        {(rows.length > 0 || initial.old_addresses.length > 0) && (
          <Button size="sm" isLoading={save.isPending} onClick={() => save.mutate()}>
            Enregistrer les redirections
          </Button>
        )}
      </div>
    </section>
  );
};
