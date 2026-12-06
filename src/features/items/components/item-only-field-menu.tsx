"use client";

import * as React from "react";
import { EyeOff, FolderInput, MoreHorizontal, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useArchiveCustomFieldMutation } from "@/features/custom-fields/hooks/use-custom-fields";
import { RenameFieldDialog } from "@/features/custom-fields/components/rename-field-dialog";
import { PromoteFieldDialog } from "@/features/custom-fields/components/promote-field-dialog";
import type { CustomFieldDefinition } from "@/types/custom-field";

interface ItemOnlyFieldMenuProps {
  folderId: string;
  definition: CustomFieldDefinition;
  /** OWNER/ADMIN do espaço — mesma regra do "Novo campo" da aba Campos. */
  canPromote: boolean;
}

// Campo só do item não tem dependentes por papel: tirar pede só confirmação.
function RemoveItemFieldDialog({
  folderId,
  definition,
  open,
  onOpenChange,
}: {
  folderId: string;
  definition: CustomFieldDefinition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const archiveMutation = useArchiveCustomFieldMutation(folderId);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tirar “{definition.name}” deste item</DialogTitle>
          <DialogDescription>O campo deixa de aparecer neste item.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={archiveMutation.isPending}
            loading={archiveMutation.isPending}
            onClick={() =>
              archiveMutation.mutate(
                { definitionId: definition.id },
                { onSuccess: () => onOpenChange(false) }
              )
            }
          >
            Tirar campo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ItemOnlyFieldMenu({ folderId, definition, canPromote }: ItemOnlyFieldMenuProps) {
  const [dialog, setDialog] = React.useState<"rename" | "promote" | "remove" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Ações do campo ${definition.name}`}
            title="Ações do campo"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            aria-label={`Renomear campo ${definition.name}`}
            onSelect={() => setDialog("rename")}
          >
            <PenLine /> Renomear
          </DropdownMenuItem>
          {canPromote ? (
            <DropdownMenuItem
              aria-label={`Levar para a pasta ${definition.name}`}
              onSelect={() => setDialog("promote")}
            >
              <FolderInput /> Levar para a pasta
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            variant="destructive"
            aria-label={`Tirar campo ${definition.name}`}
            onSelect={() => setDialog("remove")}
          >
            <EyeOff /> Tirar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog === "rename" ? (
        <RenameFieldDialog folderId={folderId} definition={definition} open onOpenChange={close} />
      ) : null}
      {dialog === "promote" ? (
        <PromoteFieldDialog folderId={folderId} definition={definition} open onOpenChange={close} />
      ) : null}
      {dialog === "remove" ? (
        <RemoveItemFieldDialog
          folderId={folderId}
          definition={definition}
          open
          onOpenChange={close}
        />
      ) : null}
    </>
  );
}
