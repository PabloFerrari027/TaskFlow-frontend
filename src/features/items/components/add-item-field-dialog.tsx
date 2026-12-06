"use client";

import { CustomFieldFormDialog } from "@/features/custom-fields/components/create-custom-field-dialog";
import { useCreateItemFieldMutation } from "@/features/custom-fields/hooks/use-custom-fields";

interface AddItemFieldDialogProps {
  folderId: string;
  itemId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Campo que só este item tem; os outros itens da pasta não ganham a linha.
export function AddItemFieldDialog({ folderId, itemId, open, onOpenChange }: AddItemFieldDialogProps) {
  const createMutation = useCreateItemFieldMutation(itemId, folderId);
  return (
    <CustomFieldFormDialog
      title="Campo neste item"
      open={open}
      onOpenChange={onOpenChange}
      isPending={createMutation.isPending}
      onSubmit={(payload, onDone) => createMutation.mutate(payload, { onSuccess: onDone })}
    />
  );
}
