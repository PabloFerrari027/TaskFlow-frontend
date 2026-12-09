import { z } from "zod";
import { WORKSPACE_NAME_MAX_LENGTH } from "./lib/workspace-limits.ts";

export const workspaceNameSchema = z.object({
  name: z
    .string()
    .min(2, "O nome precisa ter pelo menos 2 caracteres.")
    .max(
      WORKSPACE_NAME_MAX_LENGTH,
      `O nome pode ter no máximo ${WORKSPACE_NAME_MAX_LENGTH} caracteres.`
    ),
});

export type WorkspaceNameFormValues = z.infer<typeof workspaceNameSchema>;

export const inviteWorkspaceMemberSchema = z.object({
  email: z.email("Informe um e-mail válido."),
  role: z.enum(["ADMIN", "MEMBER", "GUEST"]),
});

export type InviteWorkspaceMemberFormValues = z.infer<
  typeof inviteWorkspaceMemberSchema
>;
