// Regras puras da lista única de campos da pasta (campos com papel + comuns).
// Sem React nem alias de caminho: roda direto no `node --test`.
import type { CustomFieldDefinition, FieldRole } from "../types/custom-field.ts";
import type { ItemPriority } from "../types/item.ts";

/** Rótulos padrão da prioridade (usados quando a pasta não tem a definição). */
export const ITEM_PRIORITY_LABEL: Record<ItemPriority, string> = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
  URGENT: "Urgente",
};

/** Por `position`; empate mantém a ordem recebida. */
export function sortFields(defs: CustomFieldDefinition[]): CustomFieldDefinition[] {
  return defs
    .map((def, index) => ({ def, index }))
    .sort((a, b) => a.def.position - b.def.position || a.index - b.index)
    .map(({ def }) => def);
}

/** Campos da pasta (os de item ficam fora desta fase), ordenados. */
export function folderFields(defs: CustomFieldDefinition[]): CustomFieldDefinition[] {
  return sortFields(defs.filter((def) => def.itemId == null));
}

export function activeFolderFields(defs: CustomFieldDefinition[]): CustomFieldDefinition[] {
  return folderFields(defs).filter((def) => !def.archived);
}

/** O que as telas antigas mostravam: ativos, sem papel e sem item. */
export function commonFields(defs: CustomFieldDefinition[]): CustomFieldDefinition[] {
  return activeFolderFields(defs).filter((def) => def.role == null);
}

/** Papel ausente ⇔ só existe definição arquivada dele; sem definição = presente. */
export function hasRole(defs: CustomFieldDefinition[], role: FieldRole): boolean {
  const ofRole = defs.filter((def) => def.role === role && def.itemId == null);
  return ofRole.length === 0 || ofRole.some((def) => !def.archived);
}

export function roleField(
  defs: CustomFieldDefinition[],
  role: FieldRole
): CustomFieldDefinition | undefined {
  return defs.find((def) => def.role === role && def.itemId == null && !def.archived);
}

const PRIORITY_KEYS = Object.keys(ITEM_PRIORITY_LABEL) as ItemPriority[];

/** Opções da prioridade: ordem e rótulos da definição; sem ela, os padrões. */
export function priorityOptions(
  def?: CustomFieldDefinition
): { key: ItemPriority; label: string }[] {
  if (!def || !def.options || !def.optionKeys) {
    return PRIORITY_KEYS.map((key) => ({ key, label: ITEM_PRIORITY_LABEL[key] }));
  }
  const keys = def.optionKeys;
  return def.options
    .filter((label) => keys[label] !== undefined)
    .map((label) => ({ key: keys[label] as ItemPriority, label }));
}

export function priorityLabel(def: CustomFieldDefinition | undefined, key: ItemPriority): string {
  return priorityOptions(def).find((option) => option.key === key)?.label ?? ITEM_PRIORITY_LABEL[key];
}

/** Ids dos campos ativos da pasta após mover um passo; nos extremos, a ordem inalterada. */
export function reorderIds(
  defs: CustomFieldDefinition[],
  movedId: string,
  direction: "up" | "down"
): string[] {
  const ids = activeFolderFields(defs).map((def) => def.id);
  const from = ids.indexOf(movedId);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return ids;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

export interface FieldRow {
  key: string;
  role: FieldRole | null;
  label: string;
  definition?: CustomFieldDefinition;
  /** Campo só deste item (fase 4). */
  itemOnly?: boolean;
}

export const ROLE_FALLBACK_LABELS: [FieldRole, string][] = [
  ["STATUS", "Etapa"],
  ["DUE_DATE", "Prazo"],
  ["ASSIGNEE", "Responsável"],
  ["PRIORITY", "Prioridade"],
  ["PARTICIPANTS", "Quem acompanha"],
  ["START_DATE", "Começa em"],
  ["MILESTONE", "Marco"],
  ["ESTIMATE", "Tempo estimado"],
  ["STORY_POINTS", "Pontos de esforço"],
];

/**
 * Linhas da lista única do item: campos ativos da pasta na ordem dela, mais uma
 * linha padrão para cada papel presente (sem definição = presente) que não
 * tem definição ativa — assim a lista não some se as definições não chegam.
 */
export function folderFieldRows(defs: CustomFieldDefinition[]): FieldRow[] {
  const rows: FieldRow[] = activeFolderFields(defs).map((definition) => ({
    key: definition.id,
    role: definition.role,
    label: definition.name,
    definition,
  }));
  for (const [role, label] of ROLE_FALLBACK_LABELS) {
    if (!hasRole(defs, role) || roleField(defs, role)) continue;
    rows.push({ key: `role:${role}`, role, label });
  }
  return rows;
}

/**
 * Lista do detalhe do item: as linhas da pasta e, depois, os campos ativos só
 * deste item, por posição. Um campo que já veio na lista da pasta não repete.
 */
export function itemFieldRows(
  folderDefs: CustomFieldDefinition[],
  ownDefs: CustomFieldDefinition[]
): FieldRow[] {
  const rows = folderFieldRows(folderDefs);
  const seen = new Set(rows.map((row) => row.key));
  const own = sortFields(ownDefs.filter((def) => !def.archived && def.itemId != null && !seen.has(def.id)));
  for (const definition of own) {
    rows.push({ key: definition.id, role: null, label: definition.name, definition, itemOnly: true });
  }
  return rows;
}

/** Nome do papel na pasta: o da definição ativa; sem ela, o rótulo padrão. */
export function roleLabel(def: CustomFieldDefinition | undefined, role: FieldRole): string {
  return def?.name ?? ROLE_FALLBACK_LABELS.find(([r]) => r === role)?.[1] ?? role;
}

/** Filtros ligados a papéis (os demais não dependem da pasta). */
export interface RoleFilters {
  statuses: unknown[];
  priorities: unknown[];
  assignees: unknown[];
  due: string;
  dueFrom: string;
  dueTo: string;
}

/**
 * Filtros efetivos: o de um papel ausente na pasta volta ao valor vazio (não
 * entra na consulta). Não altera o objeto recebido — a visão salva fica intacta.
 */
export function withoutAbsentRoleFilters<T extends RoleFilters>(
  filters: T,
  has: (role: FieldRole) => boolean,
  empty: RoleFilters
): T {
  const next = { ...filters };
  if (!has("STATUS")) next.statuses = empty.statuses;
  if (!has("PRIORITY")) next.priorities = empty.priorities;
  if (!has("ASSIGNEE")) next.assignees = empty.assignees;
  if (!has("DUE_DATE")) {
    next.due = empty.due;
    next.dueFrom = empty.dueFrom;
    next.dueTo = empty.dueTo;
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Corpo de erro do back de um AxiosError, sem importar axios. O
// DomainExceptionFilter espalha os detalhes no nível de cima
// (`{ statusCode, code, message, ...details }`).
function errorBody(error: unknown): Record<string, unknown> | null {
  if (!isRecord(error)) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  return isRecord(data) ? data : null;
}

/** Um detalhe do erro: no nível de cima do corpo; aceita também dentro de `details`. */
function errorDetail(body: Record<string, unknown>, key: string): unknown {
  if (body[key] !== undefined) return body[key];
  return isRecord(body.details) ? body.details[key] : undefined;
}

/** Conflitos do 409 CUSTOM_FIELD_PROMOTION_CONFLICT; qualquer outro erro: null. */
export function promotionConflicts(
  error: unknown
): { definitionId: string; itemId: string; type: string }[] | null {
  const body = errorBody(error);
  if (body?.code !== "CUSTOM_FIELD_PROMOTION_CONFLICT") return null;
  const list = errorDetail(body, "conflicts");
  if (!Array.isArray(list)) return null;
  const ok = list.every(
    (c) =>
      isRecord(c) &&
      typeof c.definitionId === "string" &&
      typeof c.itemId === "string" &&
      typeof c.type === "string"
  );
  return ok ? list : null;
}

export interface FieldInUse {
  savedViews: { id: string; name: string | null; restricted: boolean }[];
  recurrences: { id: string; title: string }[];
}

/**
 * Quem usa o campo, do 409 CUSTOM_FIELD_IN_USE: visões salvas (name null =
 * visão pessoal de outra pessoa) e recorrências que o preenchem. Outro erro: null.
 */
export function fieldInUse(error: unknown): FieldInUse | null {
  const body = errorBody(error);
  if (body?.code !== "CUSTOM_FIELD_IN_USE") return null;
  const savedViews = errorDetail(body, "savedViews");
  const recurrences = errorDetail(body, "recurrences") ?? [];
  if (!Array.isArray(savedViews) || !Array.isArray(recurrences)) return null;
  const viewsOk = savedViews.every(
    (v) =>
      isRecord(v) &&
      typeof v.id === "string" &&
      (typeof v.name === "string" || v.name === null) &&
      typeof v.restricted === "boolean"
  );
  const recurrencesOk = recurrences.every(
    (r) => isRecord(r) && typeof r.id === "string" && typeof r.title === "string"
  );
  return viewsOk && recurrencesOk ? { savedViews, recurrences } : null;
}

/**
 * Frase do 409 CUSTOM_FIELD_IN_USE: nomes das visões que a pessoa vê e, no fim,
 * as visões pessoais de outras pessoas só contadas (o back não manda o nome);
 * depois, as recorrências que preenchem o campo.
 */
export function fieldInUseSentence(inUse: {
  savedViews: { name: string | null; restricted: boolean }[];
  recurrences: { title: string }[];
}): string {
  const parts: string[] = [];
  if (inUse.savedViews.length > 0) {
    const names: string[] = [];
    let hidden = 0;
    for (const view of inUse.savedViews) {
      if (view.restricted || view.name === null) hidden += 1;
      else names.push(view.name);
    }
    if (hidden === 1) names.push("uma visão pessoal de outra pessoa");
    else if (hidden > 1) names.push(`${hidden} visões pessoais de outras pessoas`);
    parts.push(`Usado nas visões: ${names.join(", ")}. Tire o filtro dessas visões antes.`);
  }
  if (inUse.recurrences.length > 0) {
    parts.push(`Usado nas recorrências: ${inUse.recurrences.map((r) => r.title).join(", ")}.`);
  }
  return parts.join(" ");
}

/** Toast de sucesso de "Deixar só em um item": cita o item e quantos ganharam cópia. */
export function restrictedMessage(itemTitle: string, copies: number): string {
  const rest =
    copies === 0
      ? "Nenhum outro item tinha valor."
      : copies === 1
        ? "1 item ganhou uma cópia."
        : `${copies} itens ganharam uma cópia.`;
  return `Campo deixado só em “${itemTitle}”. ${rest}`;
}
