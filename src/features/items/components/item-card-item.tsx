"use client";

import * as React from "react";
import { Paperclip } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ItemCardCover } from "@/features/items/components/item-cover";
import { ItemFieldValue } from "@/features/items/components/item-field-value";
import { useItemSelection } from "@/features/items/context/item-selection-context";
import { useItemPanel } from "@/features/items/hooks/use-item-panel";
import { useItemDropTarget } from "@/features/items/hooks/use-item-drop-target";
import { setLiftedDragImage, ITEM_DRAG_MIME } from "@/lib/dnd";
import { stripMarkdown } from "@/lib/markdown-format";
import { cn } from "@/lib/utils";
import type { FieldRow } from "@/lib/field-roles";
import { cardFields } from "@/lib/item-card-fields";
import type { Item } from "@/types/item";

interface ItemCardItemProps {
  item: Item;
  onReorder: (payload: { itemId: string; fromSectionId: string; targetPosition: number }) => void;
  /** Campos da pasta, na ordem dela (resolvidos uma vez pela coluna). */
  rows: FieldRow[];
  /** Valores dos campos comuns deste item (definitionId → valor). */
  values?: Map<string, unknown>;
}

export function ItemCardItem({ item, onReorder, rows, values }: ItemCardItemProps) {
  const { visible, hiddenCount } = React.useMemo(
    () => cardFields(rows, item, values),
    [rows, item, values]
  );
  const { openItem } = useItemPanel();
  const selection = useItemSelection();
  const isSelected = selection.isSelected(item.id);
  const { dropEdge, handleDragOver, handleDragLeave, handleDrop } = useItemDropTarget(
    item,
    onReorder
  );

  return (
    <div
      role="button"
      tabIndex={0}
      data-tour="item-card"
      data-tour-href={`/folders/${item.folderId}/items/${item.id}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(
          ITEM_DRAG_MIME,
          JSON.stringify({ itemId: item.id, sectionId: item.sectionId })
        );
        e.dataTransfer.effectAllowed = "move";
        setLiftedDragImage(e);
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={(e) => {
        // With something already selected a click keeps picking (Ctrl/Shift
        // always does); otherwise it opens the item like before.
        if (selection.count > 0 || e.ctrlKey || e.metaKey || e.shiftKey) selection.toggle(item);
        else openItem(item.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openItem(item.id);
        }
      }}
      className={cn(
        "group/card relative flex w-full cursor-grab flex-col gap-2.5 rounded-lg border border-border/60 bg-background p-3.5 text-left transition-colors hover:bg-muted/50 active:cursor-grabbing",
        isSelected && "border-primary bg-primary/5 hover:bg-primary/10",
        dropEdge === "above" && "shadow-[inset_0_2px_0_0_var(--primary)]",
        dropEdge === "below" && "shadow-[inset_0_-2px_0_0_var(--primary)]"
      )}
    >
      <Checkbox
        checked={isSelected}
        aria-label={`Selecionar o item “${item.title}”`}
        onCheckedChange={() => selection.toggle(item)}
        // The card opens the item on click and on Enter/Space — neither should
        // fire when the checkbox itself is used.
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          // Straddles the card's corner: the 14px padding keeps it off the text.
          "absolute -top-1.5 -left-1.5 z-10 bg-background shadow-xs dark:bg-background",
          // Hidden until hover/focus, but always there once anything is picked
          // and on touch screens where there is no hover.
          !isSelected &&
            selection.count === 0 &&
            "opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        )}
      />

      <ItemCardCover item={item} />

      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-foreground">{item.title}</span>
        {item.attachments.length > 0 ? (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <Paperclip className="size-3.5" />
            {item.attachments.length}
          </span>
        ) : null}
      </div>

      {item.description ? (
        <p className="line-clamp-2 text-xs text-muted-foreground">{stripMarkdown(item.description)}</p>
      ) : null}

      {visible.length > 0 ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          {visible.map((field) => (
            <React.Fragment key={field.key}>
              <dt className="max-w-28 truncate text-xs text-muted-foreground">{field.label}</dt>
              <dd className="min-w-0">
                <ItemFieldValue field={field} folderId={item.folderId} item={item} />
              </dd>
            </React.Fragment>
          ))}
        </dl>
      ) : null}

      {hiddenCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          {hiddenCount === 1 ? "+1 campo" : `+${hiddenCount} campos`}
        </p>
      ) : null}
    </div>
  );
}
