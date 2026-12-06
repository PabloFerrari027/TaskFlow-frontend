"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRenameCustomFieldMutation } from "@/features/custom-fields/hooks/use-custom-fields";
import type { CustomFieldDefinition } from "@/types/custom-field";

interface RenameFieldDialogProps {
  folderId: string;
  definition: CustomFieldDefinition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// O pai remonta o diálogo (`key`) a cada campo, então o estado inicial basta.
export function RenameFieldDialog({
  folderId,
  definition,
  open,
  onOpenChange,
}: RenameFieldDialogProps) {
  const renameMutation = useRenameCustomFieldMutation(folderId);
  const [name, setName] = React.useState(definition.name);
  const trimmed = name.trim();
  const canSave = trimmed.length >= 2 && trimmed !== definition.name;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    renameMutation.mutate(
      { definitionId: definition.id, name: trimmed, itemId: definition.itemId },
      { onSuccess: () => onOpenChange(false) }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Renomear campo</DialogTitle>
          </DialogHeader>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Nome do campo"
            maxLength={100}
            autoFocus
          />
          {trimmed.length < 2 ? (
            <p className="text-sm text-destructive">O nome precisa ter pelo menos 2 caracteres.</p>
          ) : null}
          <DialogFooter>
            <Button
              type="submit"
              disabled={!canSave || renameMutation.isPending}
              loading={renameMutation.isPending}
            >
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
