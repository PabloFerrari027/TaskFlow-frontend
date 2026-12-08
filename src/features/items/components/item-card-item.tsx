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
  const { dropEdge, dropAxis, handleDragOver, handleDragLeave, handleDrop } = useItemDropTarget(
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
        "group/card relative flex w-full min-w-0 cursor-grab flex-col gap-2.5 rounded-lg border border-border/60 bg-background p-3.5 text-left shadow-xs transition-colors hover:border-border hover:bg-muted/30 active:cursor-grabbing",
        isSelected && "border-primary bg-primary/5 hover:bg-primary/10",
        // Line on the side the item will land: top/bottom in a one-track list,
        // left/right when cards sit side by side in the grid.
        dropEdge === "above" && dropAxis === "y" && "shadow-[inset_0_2px_0_0_var(--primary)]",
        dropEdge === "below" && dropAxis === "y" && "shadow-[inset_0_-2px_0_0_var(--primary)]",
        dropEdge === "above" && dropAxis === "x" && "shadow-[inset_2px_0_0_0_var(--primary)]",
        dropEdge === "below" && dropAxis === "x" && "shadow-[inset_-2px_0_0_0_var(--primary)]"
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

      <div className="flex items-start justify-between gap-3">
        <span className="line-clamp-2 text-sm leading-5 font-semibold text-foreground">
          {item.title}
        </span>
        {item.attachments.length > 0 ? (
          <span className="flex h-5 shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">
            <Paperclip className="size-3.5" />
            {item.attachments.length}
          </span>
        ) : null}
      </div>

      {item.description ? (
        <p className="-mt-1.5 line-clamp-2 text-xs leading-4 text-muted-foreground">
          {stripMarkdown(item.description)}
        </p>
      ) : null}

      {visible.length > 0 ? (
        // One fixed label track (6rem) for every card, so values start at the
        // same x in all of them; every row is at least 24px tall (chips are 20,
        // avatars 24), so text rows and chip rows share one rhythm.
        <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 border-t border-border/50 pt-2">
          {visible.map((field) => (
            <React.Fragment key={field.key}>
              <dt className="flex min-h-6 min-w-0 items-center text-xs text-muted-foreground">
                <span className="leading-tight break-words" title={field.label}>
                  {field.label}
                </span>
              </dt>
              <dd className="flex min-h-6 min-w-0 items-center py-0.5 text-xs font-medium text-foreground tabular-nums">
                <ItemFieldValue field={field} folderId={item.folderId} item={item} />
              </dd>
            </React.Fragment>
          ))}
          {hiddenCount > 0 ? (
            <dd className="col-start-2 flex min-h-6 items-center text-[11px] text-muted-foreground">
              {hiddenCount === 1 ? "+1 campo" : `+${hiddenCount} campos`}
            </dd>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}
