// Colunas da visão "Linhas": ordem, largura e alinhamento. Regras puras, sem React.
import type { FieldRow } from "./field-roles.ts";
import { isEmptyFieldValue, roleValue, type FieldValuesByItem } from "./item-card-fields.ts";
import type { Item } from "../types/item.ts";

// Larguras fixas (px) das colunas de seleção, título (mínimo) e abrir.
export const SELECT_COLUMN_WIDTH = 40;
export const TITLE_COLUMN_MIN_WIDTH = 280;
export const OPEN_COLUMN_WIDTH = 48;
/**
 * Largura das colunas fixas (seleção + título) quando a tabela rola: vai em
 * `scroll-padding-left` do rolador, para um editor focado com Tab não ficar
 * escondido embaixo delas.
 */
export const STICKY_COLUMNS_WIDTH = SELECT_COLUMN_WIDTH + TITLE_COLUMN_MIN_WIDTH;

/**
 * Os campos comuns da pasta vêm logo depois do título (são o que a pasta
 * registra); os papéis (etapa, prazo, responsável...) vêm depois. Cada grupo
 * mantém a ordem da aba "Campos". A ordem não depende dos valores, para uma
 * coluna não pular de lugar ao ser preenchida.
 */
export function tableColumns(rows: FieldRow[]): FieldRow[] {
  return [...rows.filter((row) => !row.role), ...rows.filter((row) => row.role)];
}

/** Números, estimativa e pontos: à direita e com algarismos de largura fixa. */
export function isNumericColumn(row: FieldRow): boolean {
  if (row.role === "ESTIMATE" || row.role === "STORY_POINTS") return true;
  return !row.role && row.definition?.type === "NUMBER";
}

/** Largura da coluna pelo tipo do campo, em px. */
export function columnWidth(row: FieldRow): number {
  switch (row.role) {
    case "MILESTONE":
      return 112;
    case "STORY_POINTS":
      return 128;
    case "ESTIMATE":
      return 152;
    case "DUE_DATE":
    case "START_DATE":
      return 152;
    case "STATUS":
    case "PRIORITY":
      return 160;
    case "ASSIGNEE":
      return 184;
    case "PARTICIPANTS":
      return 160;
  }
  switch (row.definition?.type) {
    case "CHECKBOX":
      return 112;
    case "NUMBER":
      return 136;
    case "DATE":
      return 144;
    case "SINGLE_SELECT":
    case "PEOPLE":
      return 160;
    case "TEXT":
    case "MULTI_SELECT":
      return 224;
  }
  return 176;
}

/** Largura mínima da tabela (e da coluna do quadro que a contém). */
export function tableMinWidth(rows: FieldRow[]): number {
  return (
    SELECT_COLUMN_WIDTH +
    TITLE_COLUMN_MIN_WIDTH +
    rows.reduce((sum, row) => sum + columnWidth(row), 0) +
    OPEN_COLUMN_WIDTH
  );
}

/**
 * Colunas sem valor em nenhum dos itens mostrados (o cabeçalho fica apagado).
 * Sem `values` (lote carregando ou com falha) os campos comuns não contam como
 * vazios, para o cabeçalho não piscar de apagado para normal quando o lote chega.
 */
export function emptyColumnKeys(
  rows: FieldRow[],
  items: Item[],
  values: FieldValuesByItem | undefined
): Set<string> {
  const empty = new Set<string>();
  if (items.length === 0) return empty;
  for (const row of rows) {
    if (!row.role && !values) continue;
    const allEmpty = items.every((item) =>
      isEmptyFieldValue(row.role ? roleValue(item, row.role) : values?.get(item.id)?.get(row.key))
    );
    if (allEmpty) empty.add(row.key);
  }
  return empty;
}
