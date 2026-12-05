import { z } from "zod";
import type { CustomFieldType } from "@/types/custom-field";

export const CUSTOM_FIELD_TYPES = [
  "TEXT",
  "NUMBER",
  "DATE",
  "SINGLE_SELECT",
  "MULTI_SELECT",
  "CHECKBOX",
  "PEOPLE",
] as const;

export const CUSTOM_FIELD_TYPE_LABEL: Record<CustomFieldType, string> = {
  TEXT: "Texto",
  NUMBER: "Número",
  DATE: "Data",
  SINGLE_SELECT: "Seleção única",
  MULTI_SELECT: "Seleção múltipla",
  CHECKBOX: "Caixa de seleção",
  PEOPLE: "Pessoas",
  // Só aparecem em campos com papel (não são oferecidos na criação).
  STATUS: "Etapa (fluxo)",
  DURATION: "Duração",
};

const SELECT_TYPES = ["SINGLE_SELECT", "MULTI_SELECT"];

export const createCustomFieldSchema = z
  .object({
    name: z.string().min(2, "O nome precisa ter pelo menos 2 caracteres."),
    type: z.enum(CUSTOM_FIELD_TYPES),
    options: z.array(z.object({ value: z.string(), color: z.string().nullable() })).optional(),
  })
  .refine(
    (data) =>
      !SELECT_TYPES.includes(data.type) ||
      (data.options ?? []).some((option) => option.value.trim().length > 0),
    {
      message: "Informe ao menos uma opção.",
      path: ["options"],
    }
  );

export type CreateCustomFieldFormValues = z.infer<typeof createCustomFieldSchema>;

export function sanitizeOptions(options: { value: string }[] | undefined): string[] {
  return (options ?? []).map((option) => option.value.trim()).filter(Boolean);
}
