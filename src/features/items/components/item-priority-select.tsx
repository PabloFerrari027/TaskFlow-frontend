"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { priorityOptions } from "@/lib/field-roles";
import { useFolderFieldRoles } from "@/features/custom-fields/hooks/use-custom-fields";
import { useUpdateItemMutation } from "@/features/items/hooks/use-items";
import type { ItemPriority } from "@/types/item";

const NO_PRIORITY = "__none__";

/** "Sem prioridade" is a real choice: it clears the priority (`null`). */
export function ItemPrioritySelect({
  itemId,
  folderId,
  priority,
  label = "Prioridade",
}: {
  label?: string;
  itemId: string;
  folderId: string;
  priority: ItemPriority | null;
}) {
  const updateMutation = useUpdateItemMutation(itemId);
  const { roleField } = useFolderFieldRoles(folderId);
  const options = priorityOptions(roleField("PRIORITY"));

  return (
    <Select
      value={priority ?? NO_PRIORITY}
      disabled={updateMutation.isPending}
      onValueChange={(next) => {
        const value = next === NO_PRIORITY ? null : (next as ItemPriority);
        if (value === priority) return;
        updateMutation.mutate({ priority: value });
      }}
    >
      <SelectTrigger className="w-full" aria-label={label}>
        <SelectValue placeholder="Sem prioridade" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_PRIORITY}>Sem prioridade</SelectItem>
        {options.map(({ key, label }) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
