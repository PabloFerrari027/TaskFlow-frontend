"use client";

import type { CreationTarget } from "@/features/creation/lib/creation-methods";
import { TEMPLATE_SUGGESTION_COUNT } from "@/features/folder-templates/components/template-suggestions";
import {
  useFolderTemplatesQuery,
  useWorkspaceFolderTemplatesQuery,
} from "@/features/folder-templates/hooks/use-folder-templates";
import { useWorkspaceBlueprintsQuery } from "@/features/workspace-blueprints/hooks/use-workspace-blueprints";

/**
 * How many templates the "template" card can promise, or `null` while loading
 * or on error. Mounted only on step 0. The folder count reuses the template
 * gallery's first-page key, so opening the gallery next costs no request.
 */
export function useTemplateCount(
  target: CreationTarget,
  workspaceId: string | null
): number | null {
  const isFolder = target === "folder";
  const blueprintsQuery = useWorkspaceBlueprintsQuery({}, { enabled: !isFolder });
  const systemQuery = useFolderTemplatesQuery(
    { page: 1, limit: TEMPLATE_SUGGESTION_COUNT },
    { enabled: isFolder }
  );
  const workspaceQuery = useWorkspaceFolderTemplatesQuery(isFolder ? workspaceId : null);

  if (!isFolder) {
    return blueprintsQuery.isSuccess ? blueprintsQuery.data.length : null;
  }
  if (!systemQuery.isSuccess) return null;
  return systemQuery.data.meta.total + (workspaceQuery.data?.length ?? 0);
}
