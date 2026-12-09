import { z } from "zod";
import { ITEM_DESCRIPTION_MAX_LENGTH, ITEM_TITLE_MAX_LENGTH } from "./lib/item-limits.ts";

const NONE = "__none__";

export const itemFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Informe um título.")
    .max(ITEM_TITLE_MAX_LENGTH, `O título pode ter no máximo ${ITEM_TITLE_MAX_LENGTH} caracteres.`),
  description: z
    .string()
    .max(
      ITEM_DESCRIPTION_MAX_LENGTH,
      `A descrição pode ter no máximo ${ITEM_DESCRIPTION_MAX_LENGTH.toLocaleString("pt-BR")} caracteres.`
    )
    .optional(),
  assigneeId: z.string().optional(),
  sectionId: z.string().min(1, "Selecione uma coluna."),
  dueDate: z.string().optional(),
  /** "HH:mm"; only used together with a dueDate. */
  dueTime: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  mentionedUserIds: z.array(z.string()).max(50, "No máximo 50 menções."),
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export { NONE as UNASSIGNED_VALUE, NONE as NO_PRIORITY_VALUE };
