"use client";

import { ITEM_TITLE_MAX_LENGTH } from "@/features/items/lib/item-limits";
import * as React from "react";
import { Loader2, PanelRightOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ItemPriorityBadge } from "@/components/shared/status-badge";
import { priorityLabel, priorityOptions, type FieldRow } from "@/lib/field-roles";
import { isEmptyFieldValue, roleValue, type CardField, type FieldValuesByItem } from "@/lib/item-card-fields";
import {
  columnWidth,
  emptyColumnKeys,
  isNumericColumn,
  tableColumns,
  tableMinWidth,
} from "@/lib/item-table-columns";
import { ItemFieldValue } from "@/features/items/components/item-field-value";
import type { CustomFieldDefinition } from "@/types/custom-field";
import { ItemStatusSelect } from "@/features/items/components/item-status-select";
import { AssigneeSelect } from "@/features/items/components/assignee-select";
import { useItemSelection } from "@/features/items/context/item-selection-context";
import { ItemTitleCell } from "@/features/items/components/item-inline-text-fields";
import { useItemPanel } from "@/features/items/hooks/use-item-panel";
import {
  useCreateItemMutation,
  useUnassignItemMutation,
  useUpdateItemMutation,
} from "@/features/items/hooks/use-items";
import { dueDateFromDay, toDateInputValue } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Item, ItemPriority } from "@/types/item";

// Cells look like plain table text until hovered or focused, like a spreadsheet:
// the select's chevron only shows on the row's hover/focus (always on touch).
const CELL_TRIGGER_CLASS =
  "w-full border-transparent bg-transparent shadow-none hover:border-input dark:bg-transparent dark:hover:bg-input/30 [&>svg:last-child]:opacity-0 group-hover/row:[&>svg:last-child]:opacity-100 focus-visible:[&>svg:last-child]:opacity-100 data-[state=open]:[&>svg:last-child]:opacity-100 [@media(hover:none)]:[&>svg:last-child]:opacity-100";
// Fixed row height: every cell is 40px whatever it holds (chip, avatar, text).
const CELL_CLASS = "h-10 border-r border-border/60 p-0.5! last:border-r-0";
// Selection and title stay put while the board scrolls sideways; they need an
// opaque background that follows the row's hover/selected tint. In a
// collapsed-border table a sticky cell's own border scrolls away with the
// grid, so the last sticky column draws its right edge as an inset shadow.
const STICKY_EDGE_CLASS = "shadow-[inset_-1px_0_0_var(--border)]";
const STICKY_CELL_CLASS =
  "sticky z-10 bg-background group-hover/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] group-data-[state=selected]/row:bg-muted";

function StatusCell({ item }: { item: Item }) {
  return (
    <ItemStatusSelect item={item} silent asBadge triggerClassName={CELL_TRIGGER_CLASS} />
  );
}

// Same set-only rule as `ItemPrioritySelect`: the API can't clear a priority,
// so "Sem prioridade" is only a placeholder that goes away once one is chosen.
function PriorityCell({ item, field }: { item: Item; field?: CustomFieldDefinition }) {
  const mutation = useUpdateItemMutation(item.id, { silent: true });

  return (
    <Select
      value={item.priority ?? ""}
      disabled={mutation.isPending}
      onValueChange={(next) => mutation.mutate({ priority: next as ItemPriority })}
    >
      <SelectTrigger aria-label="Prioridade do item" className={CELL_TRIGGER_CLASS}>
        {/* Empty stays empty (no "Sem prioridade"): the chevron shows it's editable. */}
        <SelectValue placeholder="">
          {item.priority ? (
            <ItemPriorityBadge priority={item.priority} label={priorityLabel(field, item.priority)} />
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {priorityOptions(field).map(({ key, label }) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// The main assignee only; clearing goes through the dedicated unassign call
// (`useUnassignItemMutation`). Co-assignees are edited in the item panel.
function AssigneeCell({ folderId, item }: { folderId: string; item: Item }) {
  const updateMutation = useUpdateItemMutation(item.id, { silent: true });
  const unassignMutation = useUnassignItemMutation(item.id, { silent: true });
  const isPending = updateMutation.isPending || unassignMutation.isPending;

  return (
    <div className={cn(isPending && "pointer-events-none opacity-60")}>
      <AssigneeSelect
        folderId={folderId}
        value={item.assigneeId ?? undefined}
        hideEmptyLabel
        ariaLabel="Responsável do item"
        triggerClassName={CELL_TRIGGER_CLASS}
        onChange={(next) => {
          if (next === (item.assigneeId ?? undefined)) return;
          if (next) updateMutation.mutate({ assigneeId: next });
          else unassignMutation.mutate();
        }}
      />
    </div>
  );
}

// Set-only like the priority (the API can't clear a due date). Committed on
// blur/Enter rather than on every change: typing a year into a native date
// input fires a valid `change` for each intermediate value.
function DueDateCell({ item }: { item: Item }) {
  const mutation = useUpdateItemMutation(item.id, { silent: true });
  const [draft, setDraft] = React.useState<string | null>(null);
  const serverValue = toDateInputValue(item.dueDate);
  const value = draft ?? serverValue;

  function commit() {
    if (draft && draft !== serverValue) {
      mutation.mutate({ dueDate: dueDateFromDay(draft, item) });
    }
    setDraft(null);
  }

  return (
    <Input
      type="date"
      aria-label="Prazo do item"
      value={value}
      data-empty={value ? undefined : ""}
      disabled={mutation.isPending}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(null);
      }}
      // Empty and unfocused it shows nothing — no "dd/mm/aaaa" in every row —
      // and the calendar icon only shows on the row's hover/focus.
      className="h-8 border-transparent bg-transparent px-2.5 tabular-nums shadow-none hover:border-input focus-visible:border-ring dark:bg-transparent data-empty:not-focus:text-transparent [&::-webkit-calendar-picker-indicator]:opacity-0 group-hover/row:[&::-webkit-calendar-picker-indicator]:opacity-60 focus:[&::-webkit-calendar-picker-indicator]:opacity-60 [@media(hover:none)]:[&::-webkit-calendar-picker-indicator]:opacity-60"
    />
  );
}

// Editable roles keep their inline editors; any other column is read-only.
function FieldCell({
  folderId,
  item,
  row,
  values,
}: {
  folderId: string;
  item: Item;
  row: FieldRow;
  values?: FieldValuesByItem;
}) {
  switch (row.role) {
    case "STATUS":
      return <StatusCell item={item} />;
    case "PRIORITY":
      return <PriorityCell item={item} field={row.definition} />;
    case "ASSIGNEE":
      return <AssigneeCell folderId={folderId} item={item} />;
    case "DUE_DATE":
      return <DueDateCell item={item} />;
  }
  const value = row.role ? roleValue(item, row.role) : values?.get(item.id)?.get(row.key);
  if (isEmptyFieldValue(value)) return null;
  const field: CardField = {
    key: row.key,
    label: row.label,
    role: row.role,
    definition: row.definition,
    value,
  };
  return (
    <div className={cn("px-2.5 text-sm", isNumericColumn(row) && "text-right tabular-nums")}>
      <ItemFieldValue field={field} folderId={folderId} item={item} />
    </div>
  );
}

function ItemRow({
  folderId,
  item,
  rows,
  values,
}: {
  folderId: string;
  item: Item;
  rows: FieldRow[];
  values?: FieldValuesByItem;
}) {
  const { openItem } = useItemPanel();
  const selection = useItemSelection();
  const isSelected = selection.isSelected(item.id);

  return (
    <TableRow className="group/row" data-state={isSelected ? "selected" : undefined}>
      <TableCell className={cn(CELL_CLASS, STICKY_CELL_CLASS, "left-0 text-center")}>
        <Checkbox
          className="mx-auto"
          checked={isSelected}
          aria-label={`Selecionar o item “${item.title}”`}
          onCheckedChange={() => selection.toggle(item)}
        />
      </TableCell>
      <TableCell className={cn(CELL_CLASS, STICKY_CELL_CLASS, STICKY_EDGE_CLASS, "left-10")}>
        <ItemTitleCell itemId={item.id} title={item.title} />
      </TableCell>
      {rows.map((row) => (
        <TableCell key={row.key} className={CELL_CLASS}>
          <FieldCell folderId={folderId} item={item} row={row} values={values} />
        </TableCell>
      ))}
      <TableCell className={cn(CELL_CLASS, "text-center")}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Abrir o item “${item.title}”`}
              onClick={() => openItem(item.id)}
            >
              <PanelRightOpen />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Abrir detalhes</TooltipContent>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}

// Last row of the table: type a title and press Enter to add an item, and the
// field stays focused for the next one.
function QuickAddRow({
  folderId,
  sectionId,
  colSpan,
}: {
  folderId: string;
  sectionId: string;
  colSpan: number;
}) {
  const createMutation = useCreateItemMutation(folderId, { silent: true });
  const [title, setTitle] = React.useState("");

  function submit() {
    const next = title.trim().slice(0, ITEM_TITLE_MAX_LENGTH);
    if (!next || createMutation.isPending) return;
    createMutation.mutate({ title: next, sectionId }, { onSuccess: () => setTitle("") });
  }

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="p-0.5!">
        <div className="relative">
          <Plus className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Título do novo item"
            maxLength={ITEM_TITLE_MAX_LENGTH}
            placeholder="Novo item — digite o título e pressione Enter"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
              if (e.key === "Escape") setTitle("");
            }}
            className="h-8 border-transparent bg-transparent pl-8 shadow-none hover:border-input focus-visible:border-ring dark:bg-transparent"
          />
          {createMutation.isPending ? (
            <Loader2 className="absolute top-1/2 right-2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}

const HEAD_CLASS =
  "h-9! border-r border-border/60 bg-background px-3 text-xs font-medium text-muted-foreground last:border-r-0";

/**
 * Spreadsheet-style view of one column's items: every cell edits in place and
 * saves on its own. Rows aren't draggable here — reordering stays on the cards view.
 */
export function ItemTable({
  folderId,
  sectionId,
  items,
  canManage,
  rows,
  values,
  emptyMessage = "Nenhum item aqui ainda.",
  scrollable = true,
}: {
  folderId: string;
  sectionId: string;
  items: Item[];
  canManage: boolean;
  rows: FieldRow[];
  values?: FieldValuesByItem;
  emptyMessage?: string;
  // The table has a minimum width. When the parent already guarantees that
  // width and owns the horizontal scroll (the board), pass `false` so the table
  // doesn't grow a second scrollbar of its own inside the column.
  scrollable?: boolean;
}) {
  const selection = useItemSelection();
  const columns = React.useMemo(() => tableColumns(rows), [rows]);
  const emptyKeys = React.useMemo(
    () => emptyColumnKeys(columns, items, values),
    [columns, items, values]
  );
  const minWidth = tableMinWidth(columns);
  const colSpan = columns.length + 3;
  const selectedHere = items.filter((item) => selection.isSelected(item.id)).length;
  const allSelected = items.length > 0 && selectedHere === items.length;

  return (
    <div
      className={cn(
        "rounded-md border border-border/60 bg-background",
        // Scrolling on its own (dedicated page), the table keeps focused
        // editors clear of the sticky columns: scroll-pl-80 = 320px =
        // STICKY_COLUMNS_WIDTH. On the board the board's scroller does it.
        scrollable
          ? "**:data-[slot=table-container]:scroll-pl-80"
          : "**:data-[slot=table-container]:overflow-visible"
      )}
    >
      <Table className="table-fixed" style={{ minWidth }}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn(HEAD_CLASS, "sticky left-0 z-10 w-10 px-0.5!")}>
              <Checkbox
                className="mx-auto"
                checked={allSelected ? true : selectedHere > 0 ? "indeterminate" : false}
                disabled={items.length === 0}
                aria-label="Selecionar todos os itens desta coluna"
                onCheckedChange={() =>
                  allSelected
                    ? selection.deselect(items.map((item) => item.id))
                    : selection.select(items)
                }
              />
            </TableHead>
            <TableHead className={cn(HEAD_CLASS, "sticky left-10 z-10 w-auto", STICKY_EDGE_CLASS)}>Item</TableHead>
            {columns.map((row) => (
              <TableHead
                key={row.key}
                style={{ width: columnWidth(row) }}
                // A column no item here fills is kept (the folder decides the
                // columns) but recedes, so the filled ones lead the eye.
                title={emptyKeys.has(row.key) ? `Nenhum item desta coluna tem “${row.label}”` : row.label}
                className={cn(
                  HEAD_CLASS,
                  "py-1 whitespace-normal",
                  isNumericColumn(row) && "text-right",
                  emptyKeys.has(row.key) && "text-muted-foreground/70"
                )}
              >
                <span className="line-clamp-2 leading-tight break-words">{row.label}</span>
              </TableHead>
            ))}
            <TableHead className={cn(HEAD_CLASS, "w-12")}>
              <span className="sr-only">Abrir</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={colSpan} className="py-6 text-center text-sm text-muted-foreground">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            items.map((item) => (
              <ItemRow
                key={item.id}
                folderId={folderId}
                item={item}
                rows={columns}
                values={values}
              />
            ))
          )}
          {canManage ? <QuickAddRow folderId={folderId} sectionId={sectionId} colSpan={colSpan} /> : null}
        </TableBody>
      </Table>
    </div>
  );
}
