import { shortenId } from "../../../lib/format.ts";
import type { CustomFieldType, CustomFieldValue } from "../../../types/custom-field.ts";

/**
 * Texto que o <input> mostra para o valor guardado. A API devolve DATE como
 * ISO completo ("2026-12-25T00:00:00.000Z"), mas <input type="date"> só
 * aceita "yyyy-MM-dd"; fora disso ele fica vazio.
 */
export function toInputText(type: CustomFieldType, value: CustomFieldValue | undefined): string {
  if (value == null) return "";
  if (type === "DATE") return String(value).slice(0, 10);
  return String(value);
}

/** Rótulo de uma pessoa no campo PEOPLE: "Você", o nome, ou o id abreviado. */
export function personLabel(
  userId: string,
  currentUserId: string | null | undefined,
  names: ReadonlyMap<string, string>
): string {
  if (userId === currentUserId) return "Você";
  return names.get(userId) ?? shortenId(userId);
}

export type NumberBlurAction =
  | { kind: "none" }
  | { kind: "restore" }
  | { kind: "save"; value: number | null };

/**
 * O que fazer ao sair de um <input type="number">. Texto que o navegador não
 * consegue ler (ex.: "1e", "--1") chega como "" com `validity.badInput`; isso
 * não é "esvaziar o campo", então não salva (null apagaria o número) e o
 * input volta ao valor do servidor.
 */
export function numberBlurAction(
  text: string,
  badInput: boolean,
  value: CustomFieldValue | undefined
): NumberBlurAction {
  if (badInput) return { kind: "restore" };
  const num = text === "" ? null : Number(text);
  if (num === (value ?? null)) return { kind: "none" };
  return { kind: "save", value: num };
}
