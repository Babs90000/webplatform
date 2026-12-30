import React, { useMemo } from "react";
import { encode } from "uqr";
import { Button } from "@/shared/components/Button";
import { toast } from "@/store/toast";
import styles from "./PublishModal.module.css";

/** Marge blanche exigée par la norme, sans laquelle certains téléphones ne lisent rien. */
const MARGIN = 4;
const PRINT_PIXELS = 1600;

/** « src=qr » : les visites venues du QR code sont comptées à part. */
export const qrTarget = (siteUrl: string): string => {
  const url = new URL(siteUrl);
  url.searchParams.set("src", "qr");
  return url.toString();
};

const downloadPng = (cells: boolean[][], name: string): void => {
  const scale = Math.ceil(PRINT_PIXELS / cells.length);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = cells.length * scale;
  const context = canvas.getContext("2d");
  if (!context) return void toast.error("Téléchargement impossible dans ce navigateur.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  cells.forEach((row, y) =>
    row.forEach((dark, x) => dark && context.fillRect(x * scale, y * scale, scale, scale)),
  );
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = name;
  link.click();
};

/** QR code à imprimer : vitrine, carte de visite, véhicule, menu. */
export const QrCodeSection: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const cells = useMemo(
    () => encode(qrTarget(siteUrl), { ecc: "M", border: MARGIN }).data,
    [siteUrl],
  );
  const path = useMemo(
    () =>
      cells
        .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
        .join(""),
    [cells],
  );
  const host = new URL(siteUrl).hostname;

  return (
    <details className={styles.details}>
      <summary>QR code à imprimer</summary>
      <div className={styles.qr}>
        <svg
          viewBox={`0 0 ${cells.length} ${cells.length}`}
          role="img"
          aria-label={`QR code vers ${host}`}
          shapeRendering="crispEdges"
        >
          <rect width="100%" height="100%" fill="#fff" />
          <path d={path} fill="#000" />
        </svg>
        <div>
          <p className={styles.help}>
            Pour votre vitrine, vos cartes de visite ou votre véhicule. Choisissez d&apos;abord
            votre adresse définitive : si elle change, un QR code déjà imprimé ne mènera plus à
            votre site.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => downloadPng(cells, `qr-code-${host}.png`)}
          >
            Télécharger l&apos;image
          </Button>
        </div>
      </div>
    </details>
  );
};
