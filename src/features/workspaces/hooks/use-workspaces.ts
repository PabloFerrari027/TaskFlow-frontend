"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { workspacesService } from "@/features/workspaces/api/workspaces-service";
import { rememberCurrentWorkspaceId } from "@/lib/current-workspace-storage";
import { queryKeys } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/errors";
import { MAX_PAGE_SIZE, type PaginatedResult } from "@/types/common";
import type {
  AddWorkspaceMemberRequest,
  ChangeWorkspaceMemberRoleRequest,
  CreateWorkspaceRequest,
  InviteToWorkspaceRequest,
  RenameWorkspaceRequest,
  Workspace,
} from "@/types/workspace";

// A user's own workspace count is realistically small — fetch the max page
// size once (feeds the switcher/list everywhere) rather than paging it.
export function useWorkspacesQuery() {
  return useQuery({
    queryKey: queryKeys.workspaces.all(),
    queryFn: () => workspacesService.list({ limit: MAX_PAGE_SIZE }),
    select: (result) => result.data,
  });
}

export function useWorkspaceQuery(workspaceId: string | null) {
  return useQuery({
    queryKey: queryKeys.workspaces.detail(workspaceId ?? ""),
    queryFn: () => workspacesService.get(workspaceId as string),
    enabled: Boolean(workspaceId),
  });
}

// `deferListRefresh`: the caller refreshes the list itself. A new workspace
// in the list becomes the current one on pages that had none, unmounting
// their dialog — too early while a blueprint is still being applied.
export function useCreateWorkspaceMutation({ deferListRefresh = false } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateWorkspaceRequest) => workspacesService.create(payload),
    onSuccess: () => {
      if (deferListRefresh) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
    },
  });
}

export function useRenameWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RenameWorkspaceRequest) =>
      workspacesService.rename(workspaceId, payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.workspaces.detail(workspaceId), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
      toast.success("Espaço renomeado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useDeleteWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => workspacesService.delete(workspaceId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.workspaces.detail(workspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
      toast.success("Espaço excluído.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useAddWorkspaceMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AddWorkspaceMemberRequest) =>
      workspacesService.addMember(workspaceId, payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.workspaces.detail(workspaceId), data);
      toast.success("Membro adicionado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useChangeMemberRoleMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      memberId,
      payload,
    }: {
      memberId: string;
      payload: ChangeWorkspaceMemberRoleRequest;
    }) => workspacesService.changeMemberRole(workspaceId, memberId, payload),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.workspaces.detail(workspaceId), data);
      toast.success("Papel do membro atualizado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useRemoveMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (memberId: string) =>
      workspacesService.removeMember(workspaceId, memberId),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.workspaces.detail(workspaceId), data);
      toast.success("Membro removido.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useInviteWorkspaceMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InviteToWorkspaceRequest) =>
      workspacesService.inviteMember(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.workspaces.invitations(workspaceId),
      });
      toast.success("Convite enviado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useWorkspaceInvitationsQuery(workspaceId: string, page = 1) {
  return useQuery({
    queryKey: queryKeys.workspaces.invitations(workspaceId, page),
    queryFn: () => workspacesService.listInvitations(workspaceId, { page }),
    placeholderData: (previous) => previous,
  });
}

export function useRevokeWorkspaceInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) =>
      workspacesService.revokeInvitation(workspaceId, invitationId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.workspaces.invitations(workspaceId),
      });
      toast.success("Convite revogado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useWorkspaceInvitationPreviewQuery(token: string) {
  return useQuery({
    queryKey: queryKeys.workspaces.invitationPreview(token),
    queryFn: () => workspacesService.previewInvitation(token),
    retry: false,
  });
}

// Response is only `{ enabled }`, not a full WorkspaceDto — merge into the
// cached workspace instead of replacing it. The list is patched too: the
// current-workspace context (and so the chat) reads from it.
export function useUpdateAssistantSettingsMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (enabled: boolean) => workspacesService.updateAssistantSettings(workspaceId, enabled),
    onSuccess: ({ enabled }) => {
      queryClient.setQueryData<Workspace>(queryKeys.workspaces.detail(workspaceId), (current) =>
        current ? { ...current, assistantEnabled: enabled } : current
      );
      queryClient.setQueryData<PaginatedResult<Workspace>>(queryKeys.workspaces.all(), (current) =>
        current
          ? {
              ...current,
              data: current.data.map((w) =>
                w.id === workspaceId ? { ...w, assistantEnabled: enabled } : w
              ),
            }
          : current
      );
      toast.success(enabled ? "Assistente habilitado." : "Assistente desabilitado.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useAcceptWorkspaceInvitationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (token: string) => workspacesService.acceptInvitation(token),
    onSuccess: (workspace) => {
      // Entra no espaço aceito: o provider lê este valor ao montar o dashboard.
      rememberCurrentWorkspaceId(workspace.id);
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
    },
  });
}
