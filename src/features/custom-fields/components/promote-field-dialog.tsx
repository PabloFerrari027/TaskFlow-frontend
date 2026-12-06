"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePromoteFieldMutation } from "@/features/custom-fields/hooks/use-custom-fields";
import { CUSTOM_FIELD_TYPE_LABEL } from "@/features/custom-fields/schemas";
import { getErrorCode, getErrorMessage } from "@/lib/errors";
import { promotionConflicts } from "@/lib/field-roles";
import type { CustomFieldDefinition, CustomFieldType } from "@/types/custom-field";

interface PromoteFieldDialogProps {
  folderId: string;
  definition: CustomFieldDefinition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Conflicts = NonNullable<ReturnType<typeof promotionConflicts>>;

/** "Número — 2 itens", um por tipo, na ordem em que aparecem. */
function conflictLines(conflicts: Conflicts): string[] {
  const counts = new Map<string, number>();
  for (const conflict of conflicts) counts.set(conflict.type, (counts.get(conflict.type) ?? 0) + 1);
  return [...counts].map(([type, count]) => {
    const label = CUSTOM_FIELD_TYPE_LABEL[type as CustomFieldType] ?? type;
    return `${label} — ${count} ${count === 1 ? "item" : "itens"}`;
  });
}

// "Levar para a pasta": o campo só do item vira campo de todos os itens. Um
// 409 de conflito pede confirmação; o de nome em uso pede renomear antes.
export function PromoteFieldDialog({
  folderId,
  definition,
  open,
  onOpenChange,
}: PromoteFieldDialogProps) {
  const promoteMutation = usePromoteFieldMutation(folderId);
  const [conflicts, setConflicts] = React.useState<Conflicts | null>(null);

  function promote(confirm: boolean) {
    promoteMutation.mutate(
      { definitionId: definition.id, confirm: confirm || undefined },
      {
        onSuccess: () => onOpenChange(false),
        onError: (error) => {
          const found = confirm ? null : promotionConflicts(error);
          if (found) {
            setConflicts(found);
            return;
          }
          if (getErrorCode(error) === "CUSTOM_FIELD_NAME_TAKEN") {
            toast.error("Já existe um campo da pasta com esse nome. Renomeie antes.");
            onOpenChange(false);
            return;
          }
          toast.error(getErrorMessage(error));
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Levar “{definition.name}” para a pasta</DialogTitle>
          <DialogDescription>
            Todos os itens da pasta passam a ter este campo, vazio.
          </DialogDescription>
        </DialogHeader>

        {conflicts ? (
          <div className="space-y-2" role="alert">
            <p className="text-sm text-foreground">
              Outros itens têm um campo “{definition.name}” de outro tipo; eles continuam só nesses
              itens.
            </p>
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
              {conflictLines(conflicts).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => promote(Boolean(conflicts))}
            disabled={promoteMutation.isPending}
            loading={promoteMutation.isPending}
          >
            {conflicts ? "Levar mesmo assim" : "Levar para a pasta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
