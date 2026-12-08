// Campos da ficha do item (cards, lista, tabela): regras puras, sem React.
import type { FieldRow } from "./field-roles.ts";
import type { CustomFieldDefinition, FieldRole } from "../types/custom-field.ts";
import type { Item } from "../types/item.ts";

/** itemId → definitionId → valor. */
export type FieldValuesByItem = Map<string, Map<string, unknown>>;

export interface CardField {
  key: string;
  label: string;
  role: FieldRole | null;
  definition?: CustomFieldDefinition;
  value: unknown;
}

/** Pedaços de até `size` ids (o back-end aceita 200 por chamada; 100 mantém a URL curta para proxies). */
export function chunkIds(ids: string[], size = 100): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += size) chunks.push(ids.slice(i, i + size));
  return chunks;
}

export function indexFieldValues(
  values: { itemId: string; fieldDefinitionId: string; value: unknown }[]
): FieldValuesByItem {
  const byItem: FieldValuesByItem = new Map();
  for (const entry of values) {
    let perItem = byItem.get(entry.itemId);
    if (!perItem) {
      perItem = new Map();
      byItem.set(entry.itemId, perItem);
    }
    perItem.set(entry.fieldDefinitionId, entry.value);
  }
  return byItem;
}

/** Valor de um campo com papel: vem do próprio item, não dos valores customizados. */
export function roleValue(item: Item, role: FieldRole): unknown {
  switch (role) {
    case "STATUS":
      return item.statusId ?? item.status;
    case "DUE_DATE":
      return item.dueDate;
    case "ASSIGNEE":
      return item.assigneeIds;
    case "PRIORITY":
      return item.priority;
    case "PARTICIPANTS":
      return item.participantIds;
    case "START_DATE":
      return item.startDate;
    case "MILESTONE":
      return item.isMilestone;
    case "ESTIMATE":
      return item.estimateMinutes;
    case "STORY_POINTS":
      return item.storyPoints;
  }
}

/** Vazio: null, undefined, "", lista vazia e false. O 0 não é vazio. */
export function isEmptyFieldValue(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    value === false ||
    (Array.isArray(value) && value.length === 0)
  );
}

/** Campos preenchidos na ordem das linhas; passando de `max`, o resto vira contagem. */
export function cardFields(
  rows: FieldRow[],
  item: Item,
  values: Map<string, unknown> | undefined,
  max = 6
): { visible: CardField[]; hiddenCount: number } {
  const filled: CardField[] = [];
  for (const row of rows) {
    const value = row.role ? roleValue(item, row.role) : values?.get(row.key);
    if (isEmptyFieldValue(value)) continue;
    filled.push({
      key: row.key,
      label: row.label,
      role: row.role,
      definition: row.definition,
      value,
    });
  }
  return { visible: filled.slice(0, max), hiddenCount: Math.max(0, filled.length - max) };
}
