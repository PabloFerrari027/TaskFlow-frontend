"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { ErrorState } from "@/components/shared/error-state";
import { FoldedSection } from "@/components/shared/folded-section";
import { MemberAvatar, MemberIdLabel } from "@/components/shared/member-avatar";
import { useItemQuery } from "@/features/items/hooks/use-items";
import { ItemSectionSelect } from "@/features/items/components/item-section-select";
import { ItemFieldsList } from "@/features/items/components/item-fields-list";
import {
  ItemDescriptionField,
  ItemTitleField,
} from "@/features/items/components/item-inline-text-fields";
import { SubitemList } from "@/features/items/components/subitem-list";
import { ItemDependenciesSection } from "@/features/items/components/item-dependencies-section";
import { ItemTimeSection } from "@/features/time-tracking/components/item-time-section";
import { ItemApprovalsSection } from "@/features/approvals/components/item-approvals-section";
import { AttachmentsSection } from "@/features/items/components/attachments-section";
import { ItemCoverBanner } from "@/features/items/components/item-cover";
import { CommentComposer } from "@/features/comments/components/comment-composer";
import { CommentList } from "@/features/comments/components/comment-list";
import { ItemActivitySection } from "@/features/activity/components/item-activity-section";
import { useFolderFieldRoles } from "@/features/custom-fields/hooks/use-custom-fields";
import { cn } from "@/lib/utils";

// Shared by the full-screen item page and the side panel. One reading column
// in both: title, the few properties everyone uses, then the rest folded away.
export function ItemDetailView({
  folderId,
  itemId,
  layout = "grid",
}: {
  folderId: string;
  itemId: string;
  layout?: "grid" | "stacked";
}) {
  const itemQuery = useItemQuery(itemId);
  const { hasRole } = useFolderFieldRoles(folderId);

  if (itemQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (itemQuery.isError || !itemQuery.data) {
    return <ErrorState error={itemQuery.error} onRetry={() => itemQuery.refetch()} />;
  }

  const item = itemQuery.data;

  return (
    <div className={cn("space-y-6", layout === "grid" && "mx-auto max-w-3xl")}>
      <ItemCoverBanner item={item} />

      <div data-tour="item-main">
        {/* Both fields save on blur — no separate edit mode. */}
        <ItemTitleField itemId={item.id} title={item.title} />
        <ItemDescriptionField folderId={folderId} itemId={item.id} description={item.description} />
      </div>

      <ItemFieldsList folderId={folderId} item={item} />

      <FoldedSection
        title="Mais detalhes"
        hint="Coluna, dependências, aprovações, tempo e quem criou"
      >
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Coluna</p>
          <ItemSectionSelect folderId={folderId} itemId={item.id} sectionId={item.sectionId} />
          <p className="text-xs text-muted-foreground">
            Onde o item aparece no quadro da pasta. Mudar de coluna não muda a etapa.
          </p>
        </div>
        <Separator />
        <ItemDependenciesSection folderId={folderId} itemId={item.id} />
        <Separator />
        <ItemApprovalsSection folderId={folderId} itemId={item.id} />
        <Separator />
        <ItemTimeSection
          itemId={item.id}
          estimateMinutes={hasRole("ESTIMATE") ? item.estimateMinutes : null}
        />
        <Separator />
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Criado por</p>
          {item.createdBy ? (
            <div className="flex items-center gap-2">
              <MemberAvatar userId={item.createdBy} />
              <MemberIdLabel userId={item.createdBy} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Criador desconhecido</p>
          )}
        </div>
      </FoldedSection>

      <SubitemList folderId={folderId} parentItemId={item.id} sectionId={item.sectionId} />

      <AttachmentsSection itemId={item.id} attachments={item.attachments} />

      <div className="space-y-3" data-tour="item-comments">
        <h3 className="text-sm font-medium text-foreground">Comentários</h3>
        <CommentList itemId={item.id} folderId={folderId} />
        <CommentComposer itemId={item.id} folderId={folderId} />
      </div>

      <FoldedSection title="Histórico" hint="Cada mudança feita neste item">
        <ItemActivitySection itemId={item.id} folderId={item.folderId} showTitle={false} />
      </FoldedSection>
    </div>
  );
}
