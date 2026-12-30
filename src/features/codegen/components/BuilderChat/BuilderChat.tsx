"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, X } from "lucide-react";
import { Icon } from "@/shared/components/Icon";
import { AI_ASSISTANT_NAME } from "@/lib/branding";
import { errorMessage } from "@/lib/api";
import { toast } from "@/store/toast";
import type { ReviewExpertScores } from "../../lib/creativeCommittee";
import type { ChatMessage, EditRequest, StudioJob } from "../../store/studioStore";
import { CreativeCommitteeStrip } from "../CreativeCommitteeStrip";
import styles from "./BuilderChat.module.css";

const SUGGESTIONS = [
  "Raccourcis les textes de l'accueil",
  "Ajoute une section « Questions fréquentes »",
  "Rends le bouton de contact plus visible",
  "Ajoute une page « Tarifs »",
];

interface BuilderChatProps {
  messages: ChatMessage[];
  queue: EditRequest[];
  job: StudioJob | null;
  hasSite: boolean;
  expertScores?: ReviewExpertScores | null;
  onSend: (request: { text: string; image?: string }) => void;
  onRemoveQueued: (id: string) => void;
  onSendQueue: () => void;
  onRetry: (message: ChatMessage) => void;
  onUndo: (message: ChatMessage) => void;
  onUploadImage: (file: File) => Promise<string>;
}

export const BuilderChat: React.FC<BuilderChatProps> = ({
  messages,
  queue,
  job,
  hasSite,
  expertScores = null,
  onSend,
  onRemoveQueued,
  onSendQueue,
  onRetry,
  onUndo,
  onUploadImage,
}) => {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length, queue.length]);

  const attach = async (file: File): Promise<void> => {
    setIsUploading(true);
    try {
      setImage(await onUploadImage(file));
    } catch (err) {
      toast.error(errorMessage(err, "Import de l'image impossible. Réessayez."));
    } finally {
      setIsUploading(false);
    }
  };

  const submit = (): void => {
    const request = text.trim();
    if (!request && !image) return;
    setText("");
    setImage(null);
    onSend({ text: request, image: image ?? undefined });
  };

  const lastId = messages[messages.length - 1]?.id;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>{AI_ASSISTANT_NAME}</span>
        {expertScores && <CreativeCommitteeStrip scores={expertScores} align="start" />}
      </div>

      <div className={styles.messages} role="log" aria-label="Conversation">
        {messages.length === 0 && (
          <p className={styles.hint}>
            {hasSite
              ? "Dites ce que vous voulez changer : textes, couleurs, sections, pages. Vous pouvez aussi importer une photo et indiquer où la mettre."
              : "Lancez d'abord la génération du site. Vous pourrez ensuite demander ici vos modifications."}
          </p>
        )}
        {messages.length === 0 && hasSite && (
          <ul className={styles.suggestions}>
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  className={styles.suggestion}
                  onClick={() => {
                    setText(suggestion);
                    inputRef.current?.focus();
                  }}
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        )}
        {messages.map((message) => (
          <div
            key={message.id}
            className={`${styles.message} ${styles[message.role]} ${message.tone ? styles[message.tone] : ""}`}
          >
            {message.image && (
              // eslint-disable-next-line @next/next/no-img-element -- image du client, adresse externe
              <img src={message.image} alt="" className={styles.messageImage} />
            )}
            {message.content}
            {message.id === lastId && !job && (message.retry || message.undo || message.billing) && (
              <span className={styles.messageActions}>
                {message.billing && <Link href="/dashboard#billing">Voir mon abonnement</Link>}
                {message.retry && (
                  <button type="button" onClick={() => onRetry(message)}>
                    Réessayer
                  </button>
                )}
                {message.undo && (
                  <button type="button" onClick={() => onUndo(message)}>
                    Revenir à la version d&apos;avant
                  </button>
                )}
              </span>
            )}
          </div>
        ))}
        {job && (
          <div className={styles.typing} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        )}
        {queue.length > 0 && (
          <div className={styles.queue}>
            <span className={styles.queueTitle}>
              {job ? "À la suite" : "En attente"}
              {!job && (
                <button type="button" className={styles.queueSend} onClick={onSendQueue}>
                  Envoyer
                </button>
              )}
            </span>
            {queue.map((request) => (
              <span key={request.id} className={styles.queueItem}>
                <span>{request.text || "Image à placer"}</span>
                <button
                  type="button"
                  onClick={() => onRemoveQueued(request.id)}
                  aria-label={`Retirer la demande : ${request.text || "image"}`}
                >
                  <Icon icon={X} size="xs" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {image && (
          <div className={styles.attachment}>
            {/* eslint-disable-next-line @next/next/no-img-element -- image du client, adresse externe */}
            <img src={image} alt="" className={styles.attachmentThumb} />
            <span className={styles.attachmentLabel}>Image jointe</span>
            <button
              type="button"
              className={styles.attachmentRemove}
              onClick={() => setImage(null)}
              aria-label="Retirer l'image"
            >
              ×
            </button>
          </div>
        )}
        <textarea
          ref={inputRef}
          className={styles.input}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={
            job
              ? "Votre prochaine demande partira juste après"
              : "Ex : mets cette image en fond de l'accueil, avec un voile sombre"
          }
          rows={3}
          maxLength={7500}
          disabled={!hasSite}
          aria-label={`Demande à ${AI_ASSISTANT_NAME}`}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <div className={styles.actions}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className={styles.hiddenInput}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void attach(file);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            className={styles.attachBtn}
            onClick={() => fileInputRef.current?.click()}
            disabled={!hasSite || isUploading}
          >
            <Icon icon={ImagePlus} size="sm" />
            {isUploading ? "Import…" : "Importer une image"}
          </button>
          <button
            type="submit"
            className={styles.sendBtn}
            disabled={!hasSite || (!text.trim() && !image)}
          >
            {job ? "Ajouter" : "Envoyer"}
          </button>
        </div>
      </form>
    </div>
  );
};
