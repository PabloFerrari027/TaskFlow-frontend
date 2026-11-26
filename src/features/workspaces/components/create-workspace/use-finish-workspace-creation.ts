"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentWorkspace } from "@/features/workspaces/context/current-workspace-context";
import { queryKeys } from "@/lib/query-keys";

/**
 * Ends any "new workspace" path: refreshes the list, switches to the new
 * workspace, closes the dialog and optionally navigates.
 */
export function useFinishWorkspaceCreation(
  onClose: () => void
): (workspaceId: string, href?: string) => Promise<void> {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setWorkspaceId } = useCurrentWorkspace();

  // The list is refreshed only now (see `deferListRefresh`), and before the
  // switch: a current id missing from the list falls back to the first one.
  return async function finish(workspaceId: string, href?: string) {
    await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
    setWorkspaceId(workspaceId);
    onClose();
    if (href) router.push(href);
  };
}
