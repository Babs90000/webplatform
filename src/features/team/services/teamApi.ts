import { api } from "@/lib/api";

export type TeamRole = "owner" | "member";

export interface TeamMember {
  user_id: string;
  email: string;
  role: TeamRole;
  created_at: string;
}

export interface TeamMembersResponse {
  members: TeamMember[];
}

export interface TeamInviteResponse {
  message: string;
  user_id: string;
  email_sent: boolean;
  /** Présent si l'e-mail n'a pas pu partir et que la personne n'avait pas de compte. */
  invite_link?: string;
}

export const teamApi = {
  listMembers: (): Promise<TeamMembersResponse> =>
    api.get<TeamMembersResponse>("/team/members"),

  invite: (
    email: string,
    role: TeamRole = "member",
  ): Promise<TeamInviteResponse> =>
    api.post<TeamInviteResponse>("/team/invite", { email: email.trim().toLowerCase(), role }),

  removeMember: (userId: string): Promise<void> =>
    api.delete<void>(`/team/members/${userId}`),

  updateRole: (
    userId: string,
    role: TeamRole,
  ): Promise<{ message: string }> =>
    api.patch<{ message: string }>(`/team/members/${userId}`, { role }),
};
