"use client";

import * as React from "react";
import {
  resolveCreationCards,
  type CreationMethodCard,
  type CreationTarget,
} from "@/features/creation/lib/creation-methods";
import { useMyAiQuotaQuery } from "@/features/plans/hooks/use-ai-top-ups";
import { isAiQuotaExhausted } from "@/features/plans/lib/ai-quota";
import { canInstantiateFolderTemplate, canStartFolderImmersion } from "@/lib/permissions";
import type { WorkspaceRole } from "@/types/workspace";

/**
 * Which step-0 cards to show, joining role and AI quota.
 * Anyone can create a workspace (and becomes its owner), so both template
 * and immersion are allowed there; for a folder the workspace role decides.
 */
export function useCreationMethods(input: {
  target: CreationTarget;
  role: WorkspaceRole | undefined;
}): { cards: CreationMethodCard[]; canBuyTopUp: boolean } {
  const { target, role } = input;
  const isFolder = target === "folder";
  const canUseTemplate = isFolder ? canInstantiateFolderTemplate(role) : true;
  const canStartImmersion = isFolder ? canStartFolderImmersion(role) : true;

  const quotaEnabled = canStartImmersion;
  const quotaQuery = useMyAiQuotaQuery({ enabled: quotaEnabled });
  const quota = quotaEnabled ? quotaQuery.data : undefined;
  const aiQuotaExhausted = isAiQuotaExhausted(quota);

  const cards = React.useMemo(
    () =>
      resolveCreationCards({ canUseTemplate, canStartImmersion, aiQuotaExhausted }),
    [canUseTemplate, canStartImmersion, aiQuotaExhausted]
  );

  return { cards, canBuyTopUp: aiQuotaExhausted && quota?.topUp.purchasable === true };
}
