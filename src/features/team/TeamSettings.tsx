"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { errorMessage } from "@/lib/api";
import { AppNavbar } from "@/shared/components/AppNavbar";
import { Button } from "@/shared/components/Button";
import { CopyButton } from "@/shared/components/CopyButton";
import { ErrorMessage } from "@/shared/components/ErrorMessage";
import { Input } from "@/shared/components/Input";
import { LoadingPanel } from "@/shared/components/LoadingPanel";
import { useZodForm } from "@/shared/hooks/useZodForm";
import { toast } from "@/store/toast";
import { teamApi, type TeamMember, type TeamRole } from "./services/teamApi";
import styles from "./TeamSettings.module.css";

const inviteSchema = z.object({
  email: z.string().min(1, "Indiquez une adresse e-mail.").email("Cette adresse e-mail n'est pas valable."),
});

type InviteFormData = z.infer<typeof inviteSchema>;

const MEMBERS_KEY = ["team-members"] as const;

const ROLES: Record<TeamRole, string> = {
  owner: "Propriétaire",
  member: "Membre",
};

/** L'invitation est faite, mais son destinataire n'a pas reçu d'e-mail. */
interface PendingInvite {
  email: string;
  link: string | null;
}

export const TeamSettings: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [pendingInvite, setPendingInvite] = useState<PendingInvite | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const form = useZodForm({ schema: inviteSchema, defaultValues: { email: "" } });
  const { errors } = form.formState;

  const members = useQuery({ queryKey: MEMBERS_KEY, queryFn: teamApi.listMembers });
  const list = members.data?.members ?? [];
  const isOwner = list.some((member) => member.user_id === user?.id && member.role === "owner");
  const reload = () => queryClient.invalidateQueries({ queryKey: MEMBERS_KEY });

  const invite = useMutation({
    mutationFn: ({ email }: InviteFormData) => teamApi.invite(email),
    onMutate: () => setPendingInvite(null),
    onSuccess: (result, { email }) => {
      form.reset();
      if (result.email_sent) toast.success(`Invitation envoyée à ${email}.`);
      else setPendingInvite({ email, link: result.invite_link ?? null });
      return reload();
    },
    onError: (err) => toast.error(errorMessage(err, "Invitation impossible. Réessayez.")),
  });

  const remove = useMutation({
    mutationFn: (member: TeamMember) => teamApi.removeMember(member.user_id),
    onSuccess: (_result, member) => {
      toast.success(`${member.email} n'a plus accès à vos sites.`);
      return reload();
    },
    onError: (err) => toast.error(errorMessage(err, "Retrait impossible. Réessayez.")),
    onSettled: () => setConfirmingId(null),
  });

  return (
    <div className={styles.page} data-testid="team-settings-page">
      <AppNavbar />
      <main className={styles.container}>
        <Link href="/settings" className={styles.back}>
          ← Paramètres
        </Link>
        <h1 className={styles.title}>Équipe</h1>
        <p className={styles.subtitle}>
          Les personnes invitées peuvent modifier et publier tous vos sites. L&apos;abonnement et
          l&apos;équipe restent gérés par le propriétaire.
        </p>

        {isOwner && (
          <section className={styles.card} aria-labelledby="invite-heading">
            <h2 id="invite-heading" className={styles.cardTitle}>
              Inviter une personne
            </h2>
            <form
              onSubmit={form.handleSubmit((data) => invite.mutate(data))}
              className={styles.inviteForm}
              noValidate
            >
              <div className={styles.inviteField}>
                <Input
                  label="Adresse e-mail"
                  type="email"
                  placeholder="collegue@entreprise.fr"
                  autoComplete="off"
                  error={errors.email?.message}
                  {...form.register("email")}
                />
              </div>
              <Button type="submit" size="sm" isLoading={invite.isPending}>
                Inviter
              </Button>
            </form>
            {pendingInvite && (
              <div className={styles.pending} role="status">
                <p>
                  {pendingInvite.link
                    ? `L'e-mail n'a pas pu partir. Envoyez vous-même ce lien à ${pendingInvite.email} : il lui permet de choisir son mot de passe.`
                    : `${pendingInvite.email} a maintenant accès à vos sites, mais l'e-mail n'a pas pu partir. Prévenez cette personne : elle se connecte avec son compte habituel.`}
                </p>
                {pendingInvite.link && (
                  <div className={styles.linkRow}>
                    <code>{pendingInvite.link}</code>
                    <CopyButton value={pendingInvite.link} what="le lien d'invitation" />
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <section className={styles.card} aria-labelledby="members-heading">
          <h2 id="members-heading" className={styles.cardTitle}>
            Membres
          </h2>
          {members.isLoading && (
            <LoadingPanel variant="inline" message="Chargement de l'équipe…" />
          )}
          {members.error && list.length === 0 && (
            <ErrorMessage
              message={errorMessage(members.error, "L'équipe ne se charge pas. Réessayez.")}
              onRetry={() => void members.refetch()}
            />
          )}
          <ul className={styles.memberList}>
            {list.map((member) => {
              const removing = remove.isPending && remove.variables?.user_id === member.user_id;
              const isSelf = member.user_id === user?.id;
              return (
                <li key={member.user_id} className={styles.memberRow}>
                  <div className={styles.memberInfo}>
                    <div className={styles.memberEmail}>{member.email}</div>
                    <div className={styles.memberRole}>
                      {ROLES[member.role] ?? member.role}
                      {isSelf && " · vous"}
                    </div>
                  </div>
                  {isOwner && !isSelf && member.role !== "owner" &&
                    (confirmingId === member.user_id ? (
                      <div className={styles.confirm}>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmingId(null)}>
                          Annuler
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          isLoading={removing}
                          onClick={() => remove.mutate(member)}
                          ariaLabel={`Confirmer le retrait de ${member.email}`}
                        >
                          Retirer l&apos;accès
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmingId(member.user_id)}
                        ariaLabel={`Retirer ${member.email}`}
                      >
                        Retirer
                      </Button>
                    ))}
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </div>
  );
};
