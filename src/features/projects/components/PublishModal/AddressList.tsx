import React from "react";
import { Button } from "@/shared/components/Button";
import { CopyButton } from "@/shared/components/CopyButton";
import type { AddressState, Publication } from "../../services/publicationApi";
import styles from "./PublishModal.module.css";

const STATE_LABELS: Record<AddressState, string> = {
  active: "Fonctionne",
  dns: "Réglage à faire",
  certificate: "Bientôt prêt",
  unavailable: "Pas encore active",
};

interface AddressListProps {
  publication: Publication;
  isChecking: boolean;
  onCheck: () => void;
}

/** Adresses du site qui ne répondent pas encore, et ce qu'il reste à faire. */
export const AddressList: React.FC<AddressListProps> = ({ publication, isChecking, onCheck }) => {
  const waiting = publication.addresses.filter((address) => address.state !== "active");
  if (waiting.length === 0) return null;
  const needsDns = waiting.some((address) => address.kind === "custom" && address.state === "dns");

  return (
    <section className={styles.section}>
      <ul className={styles.addresses}>
        {waiting.map((address) => (
          <li key={address.url}>
            <span className={styles.addressLine}>
              <span className={styles.addressUrl}>{address.url.replace(/^https?:\/\/|\/$/g, "")}</span>
              <span className={styles.state}>{STATE_LABELS[address.state]}</span>
            </span>
            <span className={styles.help}>{address.message}</span>
          </li>
        ))}
      </ul>
      {needsDns && publication.dns.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.dns}>
            <caption>À ajouter dans la zone DNS, chez le vendeur du domaine</caption>
            <thead>
              <tr>
                <th scope="col">Type</th>
                <th scope="col">Nom</th>
                <th scope="col">Valeur</th>
                <th scope="col">
                  <span className={styles.srOnly}>Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {publication.dns.map((record) => (
                <tr key={`${record.type}-${record.name}`}>
                  <td>{record.type}</td>
                  <td>
                    <code>{record.name}</code>
                  </td>
                  <td>
                    <code>{record.value}</code>
                  </td>
                  <td>
                    <CopyButton value={record.value} what={`la valeur ${record.type}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Button size="sm" variant="secondary" isLoading={isChecking} onClick={onCheck}>
        Vérifier maintenant
      </Button>
    </section>
  );
};
