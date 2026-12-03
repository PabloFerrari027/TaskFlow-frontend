"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  CornerDownRight,
  Diamond,
  Pencil,
  SlidersHorizontal,
  Trash2,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ITEM_STATUS_LABEL } from "@/components/shared/status-badge";
import { CUSTOM_FIELD_TYPE_LABEL } from "@/features/custom-fields/schemas";
import {
  canRemoveSection,
  canRemoveStatus,
  moveSection,
  moveStatus,
  removeField,
  removeItem,
  removeSection,
  removeStatus,
  renameField,
  renameItem,
  renameSection,
  renameStatus,
} from "@/features/immersions/lib/skeleton-edit";
import type { ProposalDraft } from "@/types/immersion";

// The draft points by array index; MAX_DEPTH only keeps a malformed draft
// from looping the render.
const MAX_DEPTH = 20;
const STATUS_HINT = "Cada etapa (a fazer, em andamento, concluído) precisa de pelo menos um status.";
const SECTION_HINT = "A pasta precisa de pelo menos uma coluna.";

interface RowProps {
  name: string;
  onRename: (name: string) => void;
  onRemove: () => void;
  removeDisabled?: boolean;
  removeHint?: string;
  onMove?: (dir: -1 | 1) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  children?: React.ReactNode; // visual content that replaces the plain name
}

// One editable line: name (inline rename), reorder arrows and remove.
function EditableRow({
  name,
  onRename,
  onRemove,
  removeDisabled,
  removeHint,
  onMove,
  canMoveUp,
  canMoveDown,
  children,
}: RowProps) {
  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState(name);
  // Enter/Esc already settled the edit: a blur fired as the input unmounts
  // must not commit again (nor commit the value Esc discarded).
  const settledRef = React.useRef(false);

  function commit() {
    if (settledRef.current) return;
    settledRef.current = true;
    // Invalid names (empty, duplicated) are ignored by the editor helpers.
    if (value.trim() !== name) onRename(value);
    setEditing(false);
  }

  function cancel() {
    settledRef.current = true;
    setValue(name);
    setEditing(false);
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {editing ? (
        <Input
          autoFocus
          // The dialog skips its Esc-to-close for this field (see
          // create-folder-dialog's onEscapeKeyDown): Esc cancels the rename.
          data-inline-edit=""
          value={value}
          aria-label={`Novo nome de ${name}`}
          className="h-7 min-w-0 flex-1 text-sm"
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancel();
            }
          }}
        />
      ) : (
        <span className="min-w-0 flex-1 break-words text-sm text-foreground">{children ?? name}</span>
      )}
      {editing ? null : (
        <span className="flex shrink-0 items-center">
          {onMove ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Mover ${name} para cima`}
                disabled={!canMoveUp}
                onClick={() => onMove(-1)}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Mover ${name} para baixo`}
                disabled={!canMoveDown}
                onClick={() => onMove(1)}
              >
                <ArrowDown aria-hidden />
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Renomear ${name}`}
            onClick={() => {
              settledRef.current = false;
              setValue(name);
              setEditing(true);
            }}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Remover ${name}`}
            disabled={removeDisabled}
            title={removeDisabled ? removeHint : undefined}
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        </span>
      )}
    </div>
  );
}

interface TreeProps {
  draft: ProposalDraft;
  onChange: (next: ProposalDraft) => void;
  includeExampleItems: boolean;
}

function ItemNode({ index, draft, onChange, depth }: Omit<TreeProps, "includeExampleItems"> & { index: number; depth: number }) {
  if (depth > MAX_DEPTH) return null;
  const item = draft.items[index];
  const subitems = draft.items.flatMap((sub, i) => (sub.parentItemIndex === index ? [i] : []));
  return (
    <li className="space-y-1.5">
      <div className="rounded-md border border-border/60 bg-background px-3 py-1.5">
        <EditableRow
          name={item.title}
          onRename={(title) => onChange(renameItem(draft, index, title))}
          onRemove={() => onChange(removeItem(draft, index))}
        >
          <span className="inline-flex items-center gap-1.5">
            {item.isMilestone ? (
              <Diamond className="size-3.5 shrink-0 text-amber-600" aria-label="Marco" />
            ) : null}
            {item.title}
          </span>
        </EditableRow>
      </div>
      {subitems.length > 0 ? (
        <ul className="ml-4 space-y-1.5" aria-label="Subitens">
          {subitems.map((sub) => (
            <li key={sub} className="flex gap-1.5">
              <CornerDownRight className="mt-2.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <ul className="min-w-0 flex-1">
                <ItemNode index={sub} draft={draft} onChange={onChange} depth={depth + 1} />
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function SectionNode({ index, draft, onChange, includeExampleItems, depth }: TreeProps & { index: number; depth: number }) {
  if (depth > MAX_DEPTH) return null;
  const section = draft.sections[index];
  const siblings = orderedSiblings(draft, section.parentIndex);
  const at = siblings.indexOf(index);
  const children = orderedSiblings(draft, index);
  const items = draft.items.flatMap((item, i) =>
    item.sectionIndex === index && item.parentItemIndex === undefined ? [i] : [],
  );

  return (
    <li className="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-3">
      <EditableRow
        name={section.name}
        onRename={(name) => onChange(renameSection(draft, index, name))}
        onRemove={() => onChange(removeSection(draft, index))}
        removeDisabled={!canRemoveSection(draft, index)}
        removeHint={SECTION_HINT}
        onMove={(dir) => onChange(moveSection(draft, index, dir))}
        canMoveUp={at > 0}
        canMoveDown={at < siblings.length - 1}
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <Columns3 className="size-4 text-muted-foreground" aria-hidden />
          {section.name}
        </span>
      </EditableRow>
      {includeExampleItems && items.length > 0 ? (
        <ul className="space-y-1.5">
          {items.map((i) => (
            <ItemNode key={i} index={i} draft={draft} onChange={onChange} depth={0} />
          ))}
        </ul>
      ) : null}
      {children.length > 0 ? (
        <ul className="ml-3 space-y-2 border-l border-border/60 pl-3" aria-label="Subcolunas">
          {children.map((child) => (
            <SectionNode
              key={child}
              index={child}
              draft={draft}
              onChange={onChange}
              includeExampleItems={includeExampleItems}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

// Sibling section indexes of a parent, ordered by `position`.
function orderedSiblings(draft: ProposalDraft, parent: number | null): number[] {
  return draft.sections
    .flatMap((s, i) => (s.parentIndex === parent ? [i] : []))
    .sort((a, b) => draft.sections[a].position - draft.sections[b].position || a - b);
}

export function EditableStructurePreview({ draft, onChange, includeExampleItems }: TreeProps) {
  const roots = orderedSiblings(draft, null);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Workflow className="size-3.5" aria-hidden /> Etapas do fluxo
        </p>
        {draft.statuses.length === 0 ? (
          <p className="text-sm text-muted-foreground">Status padrão: A fazer, Em andamento, Concluído</p>
        ) : (
          <ul className="space-y-1">
            {draft.statuses.map((status, index) => (
              <li key={`${status.name}-${index}`} className="rounded-md border border-border/60 bg-background px-3 py-1">
                <EditableRow
                  name={status.name}
                  onRename={(name) => onChange(renameStatus(draft, index, name))}
                  onRemove={() => onChange(removeStatus(draft, index))}
                  removeDisabled={!canRemoveStatus(draft, index)}
                  removeHint={STATUS_HINT}
                  onMove={(dir) => onChange(moveStatus(draft, index, dir))}
                  canMoveUp={index > 0}
                  canMoveDown={index < draft.statuses.length - 1}
                >
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span
                      aria-hidden
                      className="size-2 rounded-full bg-muted-foreground"
                      style={status.color ? { backgroundColor: status.color } : undefined}
                    />
                    {status.name}
                    <span className="text-xs text-muted-foreground">· {ITEM_STATUS_LABEL[status.category]}</span>
                  </span>
                </EditableRow>
              </li>
            ))}
          </ul>
        )}
      </div>

      {includeExampleItems ? null : (
        <p className="text-xs text-muted-foreground">Os itens de exemplo não serão criados.</p>
      )}

      <ul className="grid gap-3">
        {roots.map((index) => (
          <SectionNode
            key={index}
            index={index}
            draft={draft}
            onChange={onChange}
            includeExampleItems={includeExampleItems}
            depth={0}
          />
        ))}
      </ul>

      {draft.customFields.length > 0 ? (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <SlidersHorizontal className="size-3.5" aria-hidden /> Campos extras
          </p>
          <ul className="space-y-1">
            {draft.customFields.map((field, index) => (
              <li key={`${field.name}-${index}`} className="rounded-md border border-border/60 bg-background px-3 py-1">
                <EditableRow
                  name={field.name}
                  onRename={(name) => onChange(renameField(draft, index, name))}
                  onRemove={() => onChange(removeField(draft, index))}
                >
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    {field.name}
                    <Badge variant="secondary">{CUSTOM_FIELD_TYPE_LABEL[field.type]}</Badge>
                  </span>
                </EditableRow>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
