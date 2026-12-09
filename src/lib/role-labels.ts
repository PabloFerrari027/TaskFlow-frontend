import type { FolderRole } from "@/types/folder";
import type { WorkspaceRole } from "@/types/workspace";

export const WORKSPACE_ROLE_LABEL: Record<WorkspaceRole, string> = {
  OWNER: "Proprietário",
  ADMIN: "Administrador",
  MEMBER: "Membro",
  GUEST: "Convidado",
};

export const FOLDER_ROLE_LABEL: Record<FolderRole, string> = {
  MEMBER: "Membro",
  GUEST: "Convidado",
};

/** Rótulo em português de um papel vindo da API (convite de espaço ou pasta). */
export function invitationRoleLabel(role: string): string {
  return (WORKSPACE_ROLE_LABEL as Record<string, string>)[role] ?? role;
}
