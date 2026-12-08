"use client";

import * as React from "react";
import { ITEM_DRAG_MIME } from "@/lib/dnd";
import { gridTrackCount, itemDropEdge } from "@/lib/item-drop-edge";
import type { Item } from "@/types/item";

export type DropEdge = "above" | "below" | null;
/** "y": lista de uma trilha (linha em cima/embaixo); "x": grade (linha à esquerda/direita). */
export type DropAxis = "x" | "y";

interface DraggedItemData {
  itemId: string;
  sectionId: string;
}

interface ReorderPayload {
  itemId: string;
  fromSectionId: string;
  targetPosition: number;
}

// Lets an item item act as a drop target for another item being dragged over
// it: the cursor's position within the item's own bounding box decides whether
// the dragged item lands before ("above") or after ("below") it in reading
// order — top/bottom half in a single-track list, left/right half when the
// parent is a grid with several tracks (cards side by side).
export function useItemDropTarget(item: Item, onDrop: (payload: ReorderPayload) => void) {
  const [dropEdge, setDropEdge] = React.useState<DropEdge>(null);
  const [dropAxis, setDropAxis] = React.useState<DropAxis>("y");

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const rect = e.currentTarget.getBoundingClientRect();
    const parent = e.currentTarget.parentElement;
    const tracks = parent ? gridTrackCount(getComputedStyle(parent).gridTemplateColumns) : 1;
    const { edge, axis } = itemDropEdge({ x: e.clientX, y: e.clientY }, rect, tracks);
    setDropEdge(edge);
    setDropAxis(axis);
  }

  function handleDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDropEdge(null);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    const edge = dropEdge;
    setDropEdge(null);
    const raw = e.dataTransfer.getData(ITEM_DRAG_MIME);
    if (!raw) return;
    const dragged = JSON.parse(raw) as DraggedItemData;
    if (dragged.itemId === item.id) return;
    onDrop({
      itemId: dragged.itemId,
      fromSectionId: dragged.sectionId,
      targetPosition: edge === "below" ? item.position + 1 : item.position,
    });
  }

  return { dropEdge, dropAxis, handleDragOver, handleDragLeave, handleDrop };
}
