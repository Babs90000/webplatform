"use client";

import React, { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MessageInbox } from "@/features/messages/components/MessageInbox";
import { useProject } from "@/features/projects/hooks/useProjects";
import { getProjectEditorPath } from "@/lib/projectRoutes";
import { AppNavbar } from "@/shared/components/AppNavbar";
import { AuthGuard } from "@/shared/components/AuthGuard";
import { Icon } from "@/shared/components/Icon";
import styles from "./messages.module.css";

interface MessagesPageProps {
  params: Promise<{ id: string }>;
}

const Messages: React.FC<{ projectId: string }> = ({ projectId }) => {
  const { data: project } = useProject(projectId);
  const name = project?.name ?? "";

  return (
    <>
      <AppNavbar />
      <main className={styles.main}>
        <Link href={getProjectEditorPath(projectId)} className={styles.back}>
          <Icon icon={ArrowLeft} size="sm" />
          Retour au site
        </Link>
        <h1 className={styles.title}>Messages reçus{name && ` · ${name}`}</h1>
        <MessageInbox projectId={projectId} siteName={name} />
      </main>
    </>
  );
};

const MessagesPage: React.FC<MessagesPageProps> = ({ params }) => {
  const { id } = use(params);
  return (
    <AuthGuard>
      <Messages projectId={id} />
    </AuthGuard>
  );
};

export default MessagesPage;
