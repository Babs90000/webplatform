"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/shared/components/Button";
import { toast } from "@/store/toast";

interface CopyButtonProps {
  value: string;
  /** Ce qui est copié, pour les lecteurs d'écran : « l'adresse du site ». */
  what: string;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ value, what }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2_000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      toast.error("Copie impossible. Sélectionnez le texte, puis copiez-le.");
    }
  };

  return (
    <Button size="sm" variant="secondary" onClick={() => void copy()} ariaLabel={`Copier ${what}`}>
      {copied ? "Copié" : "Copier"}
    </Button>
  );
};
