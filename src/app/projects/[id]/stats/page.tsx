"use client";

import React, { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteStats } from "@/features/stats/components/SiteStats";
import { useProject } from "@/features/projects/hooks/useProjects";
import { getProjectEditorPath } from "@/lib/projectRoutes";
import { AppNavbar } from "@/shared/components/AppNavbar";
import { AuthGuard } from "@/shared/components/AuthGuard";
import { Icon } from "@/shared/components/Icon";
import styles from "../messages/messages.module.css";

interface StatsPageProps {
  params: Promise<{ id: string }>;
}

const Stats: React.FC<{ projectId: string }> = ({ projectId }) => {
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
        <h1 className={styles.title}>Visites{name && ` · ${name}`}</h1>
        <SiteStats projectId={projectId} isPublished={project?.status === "published"} />
      </main>
    </>
  );
};

const StatsPage: React.FC<StatsPageProps> = ({ params }) => {
  const { id } = use(params);
  return (
    <AuthGuard>
      <Stats projectId={id} />
    </AuthGuard>
  );
};

export default StatsPage;
