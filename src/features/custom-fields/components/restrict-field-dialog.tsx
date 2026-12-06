"use client";

import * as React from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useCurrentWorkspace } from "@/features/workspaces/context/current-workspace-context";
import { MIN_SEARCH_LENGTH, useWorkspaceSearchQuery } from "@/features/search/hooks/use-search";
import { useRestrictFieldMutation } from "@/features/custom-fields/hooks/use-custom-fields";
import { getErrorMessage } from "@/lib/errors";
import { fieldInUse, fieldInUseSentence } from "@/lib/field-roles";
import type { CustomFieldDefinition } from "@/types/custom-field";

interface RestrictFieldDialogProps {
  folderId: string;
  definition: CustomFieldDefinition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function copiesSentence(copies: number) {
  return copies === 1 ? "1 item ganhou uma cópia." : `${copies} itens ganharam uma cópia.`;
}

// "Deixar só em um item": o campo comum da pasta passa a ser só do item
// escolhido; os outros itens com valor ganham uma cópia só deles. Um 409 de
// campo usado em visões salvas ou recorrências lista quem usa no próprio diálogo.
export function RestrictFieldDialog({
  folderId,
  definition,
  open,
  onOpenChange,
}: RestrictFieldDialogProps) {
  const restrictMutation = useRestrictFieldMutation(folderId);
  const [text, setText] = React.useState("");
  const [selected, setSelected] = React.useState<{ id: string; title: string } | null>(null);
  const [inUse, setInUse] = React.useState<string | null>(null);
  const q = useDebouncedValue(text.trim(), 250);
  const { workspaceId } = useCurrentWorkspace();
  const searchQuery = useWorkspaceSearchQuery(workspaceId, {
    q,
    types: ["ITEM"],
    folderId,
    limit: 20,
  });

  // A busca também cobre subpastas; o campo só pode ficar num item desta pasta.
  const candidates = (searchQuery.data?.data ?? []).filter(
    (result) => result.folderId === folderId
  );

  function restrict() {
    if (!selected) return;
    const item = selected;
    restrictMutation.mutate(
      { definitionId: definition.id, itemId: item.id },
      {
        onSuccess: ({ copies }) => {
          toast.success(`Campo deixado só em “${item.title}”. ${copiesSentence(copies)}`);
          onOpenChange(false);
        },
        onError: (error) => {
          const users = fieldInUse(error);
          if (users) {
            setInUse(fieldInUseSentence(users));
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
          <DialogTitle>Deixar “{definition.name}” só em um item</DialogTitle>
          <DialogDescription>
            O campo fica só no item escolhido. Os outros itens que já têm valor ganham uma cópia só
            deles; nada se perde.
          </DialogDescription>
        </DialogHeader>

        <Command shouldFilter={false} className="rounded-md border">
          <CommandInput
            value={text}
            onValueChange={setText}
            placeholder="Buscar item desta pasta…"
          />
          <CommandList className="max-h-56">
            {text.trim().length < MIN_SEARCH_LENGTH ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                Digite parte do nome do item que vai ficar com o campo.
              </p>
            ) : searchQuery.isFetching && candidates.length === 0 ? (
              <p className="flex items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Buscando…
              </p>
            ) : (
              <>
                <CommandEmpty>Nenhum item encontrado.</CommandEmpty>
                <CommandGroup>
                  {candidates.map((result) => (
                    <CommandItem
                      key={result.id}
                      value={result.id}
                      onSelect={() => {
                        setSelected({ id: result.id, title: result.title });
                        setInUse(null);
                      }}
                    >
                      <span className="truncate">{result.title}</span>
                      {selected?.id === result.id ? <Check className="ml-auto" /> : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>

        {selected ? (
          <p className="text-sm text-foreground">
            Item escolhido: <span className="font-medium">{selected.title}</span>
          </p>
        ) : null}

        {inUse ? (
          <p className="text-sm text-destructive" role="alert">
            {inUse}
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={restrict}
            disabled={!selected || restrictMutation.isPending}
            loading={restrictMutation.isPending}
          >
            Deixar só neste item
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
