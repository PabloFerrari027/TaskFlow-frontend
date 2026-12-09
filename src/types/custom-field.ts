export type CustomFieldType =
  | "TEXT"
  | "NUMBER"
  | "DATE"
  | "SINGLE_SELECT"
  | "MULTI_SELECT"
  | "CHECKBOX"
  | "PEOPLE"
  // Só em campos com papel (a criação por API continua nos 7 tipos acima).
  | "STATUS"
  | "DURATION";

/** Papel que um campo da pasta cumpre (atributo nativo do item). */
export type FieldRole =
  | "STATUS"
  | "DUE_DATE"
  | "START_DATE"
  | "ASSIGNEE"
  | "PARTICIPANTS"
  | "PRIORITY"
  | "MILESTONE"
  | "ESTIMATE"
  | "STORY_POINTS";

export interface CustomFieldDefinition {
  id: string;
  folderId: string;
  name: string;
  type: CustomFieldType;
  options: string[] | null;
  /** Color (#RRGGBB) per select option; options without an entry have none. */
  optionColors?: Record<string, string> | null;
  archived: boolean;
  version: number;
  description?: string | null;
  /** Papel do campo; `null` em campo comum. Papel ausente da pasta = definição `archived`. */
  role: FieldRole | null;
  position: number;
  /** Campo de item (fora desta fase); `null` em campo da pasta. */
  itemId: string | null;
  /** Chave estável por opção (ex.: `{ "Importante": "HIGH" }` na PRIORITY). */
  optionKeys: Record<string, string> | null;
}

/** O que a remoção de um papel afeta (`GET /custom-fields/:id/dependents`). */
export interface FieldDependents {
  automations: { id: string; name: string; enabled: boolean; willPause: boolean }[];
  savedViews: { id: string; name: string | null; scope: string; restricted: boolean }[];
  recurrences: { id: string; title: string }[];
  intakeForms: { id: string; name: string }[];
  charts: {
    id: string;
    name: string | null;
    pageId: string;
    pageName: string | null;
    restricted: boolean;
  }[];
}

/** Resposta de `POST /custom-fields/:id/restrict`: `copies` = itens que ganharam cópia. */
export interface RestrictFieldResult {
  definition: CustomFieldDefinition;
  copies: number;
}

export interface CreateCustomFieldDefinitionRequest {
  name: string;
  type: CustomFieldType;
  options?: string[];
  optionColors?: Record<string, string> | null;
}

export interface UpdateCustomFieldOptionsRequest {
  options: string[];
  /** Applied after the options, so renamed options keep their colors. */
  optionColors?: Record<string, string> | null;
}

export interface UpdateCustomFieldDetailsRequest {
  name?: string;
  optionColors?: Record<string, string> | null;
}

export type CustomFieldValue =
  | string
  | number
  | boolean
  | string[]
  | null;

export interface ItemCustomFieldValue {
  /** `null` when clearing a value that was never stored (PATCH with `value: null`). */
  id: string | null;
  itemId: string;
  fieldDefinitionId: string;
  value: CustomFieldValue;
  updatedAt: string;
}

export interface SetItemCustomFieldValueRequest {
  value: CustomFieldValue;
}
