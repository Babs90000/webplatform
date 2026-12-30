"use client";

import React, { useState } from "react";
import { Inbox } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { Button } from "@/shared/components/Button";
import { EmptyState } from "@/shared/components/EmptyState";
import { ErrorMessage } from "@/shared/components/ErrorMessage";
import { Icon } from "@/shared/components/Icon";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { useMessages } from "../../hooks/useMessages";
import type { SiteMessage } from "../../services/messagesApi";
import styles from "./MessageInbox.module.css";

interface MessageInboxProps {
  projectId: string;
  siteName: string;
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Le visiteur choisit son adresse : elle est encodée pour ne rien ajouter au courriel. */
const replyLink = (message: SiteMessage, siteName: string): string => {
  const address = encodeURIComponent(message.email).replace("%40", "@");
  const quote = message.message.replace(/^/gm, "> ").slice(0, 1_200);
  const query = [
    `subject=${encodeURIComponent(`Votre message${siteName ? ` à ${siteName}` : ""}`)}`,
    `body=${encodeURIComponent(`Bonjour ${message.name},\n\n\n\n${quote}`)}`,
  ].join("&");
  return `mailto:${address}?${query}`;
};

export const MessageInbox: React.FC<MessageInboxProps> = ({ projectId, siteName }) => {
  const { messages, mark, remove, exportAll } = useMessages(projectId);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const list = messages.data?.pages.flat() ?? [];

  const toggle = (message: SiteMessage): void => {
    setConfirmingId(null);
    if (openId === message.id) {
      setOpenId(null);
      return;
    }
    setOpenId(message.id);
    if (!message.read_at) mark.mutate({ id: message.id, read: true });
  };

  if (messages.isLoading) {
    return <LoadingPanel variant="inline" message="Chargement des messages…" />;
  }
  if (messages.error && list.length === 0) {
    return (
      <ErrorMessage
        title="Messages indisponibles"
        message={errorMessage(messages.error, "Réessayez dans un instant.")}
        onRetry={() => void messages.refetch()}
      />
    );
  }
  if (list.length === 0) {
    return (
      <EmptyState
        icon={<Icon icon={Inbox} size="lg" />}
        title="Aucun message"
        description="Les messages envoyés depuis le formulaire de votre site arrivent ici."
      />
    );
  }

  return (
    <>
      <div className={styles.toolbar}>
        <Button
          size="sm"
          variant="secondary"
          isLoading={exportAll.isPending}
          onClick={() => exportAll.mutate(siteName)}
        >
          Exporter pour Excel
        </Button>
      </div>
      <ul className={styles.list}>
        {list.map((message) => {
          const isOpen = openId === message.id;
          return (
            <li key={message.id} className={`${styles.item} ${message.read_at ? "" : styles.unread}`}>
              <button
                type="button"
                className={styles.summary}
                aria-expanded={isOpen}
                onClick={() => toggle(message)}
              >
                <span className={styles.name}>
                  {!message.read_at && <span className={styles.srOnly}>Non lu : </span>}
                  {message.name || message.email}
                </span>
                <span className={styles.excerpt}>{message.message}</span>
                <time className={styles.date} dateTime={message.created_at}>
                  {formatDate(message.created_at)}
                </time>
              </button>
              {isOpen && (
                <div className={styles.detail}>
                  <p className={styles.contact}>
                    <span>{message.email}</span>
                    {message.phone && (
                      <a href={`tel:${message.phone.replace(/[^\d+]/g, "")}`}>{message.phone}</a>
                    )}
                  </p>
                  <p className={styles.text}>{message.message}</p>
                  <div className={styles.actions}>
                    <a className={styles.reply} href={replyLink(message, siteName)}>
                      Répondre par courriel
                    </a>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        mark.mutate({ id: message.id, read: false });
                        setOpenId(null);
                      }}
                    >
                      Marquer comme non lu
                    </Button>
                    {confirmingId === message.id ? (
                      <Button
                        size="sm"
                        variant="danger"
                        isLoading={remove.isPending}
                        onClick={() => remove.mutate(message.id)}
                      >
                        Confirmer la suppression
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setConfirmingId(message.id)}>
                        Supprimer
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {messages.hasNextPage && (
        <Button
          variant="secondary"
          isLoading={messages.isFetchingNextPage}
          onClick={() => void messages.fetchNextPage()}
        >
          Afficher les messages plus anciens
        </Button>
      )}
    </>
  );
};
