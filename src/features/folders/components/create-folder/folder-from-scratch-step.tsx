"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import type { CreationStepProps } from "@/features/creation/components/creation-step-props";
import {
  createFolderSchema,
  type CreateFolderFormValues,
} from "@/features/folders/schemas";
import { useCreateFolderMutation } from "@/features/folders/hooks/use-folders";
import type { Folder } from "@/types/folder";

export interface FolderStepProps extends CreationStepProps {
  workspaceId: string;
  // When set, creates a sub-folder of this folder.
  parent: Folder | null;
}

/**
 * "Começar do zero": a blank folder (or sub-folder), name and description.
 * Reports busy while the POST runs: the dialog content unmounts on close,
 * which would drop the navigation in `onSuccess` and allow a duplicate create.
 */
export function FolderFromScratchStep({
  workspaceId,
  parent,
  onBack,
  onBusyChange,
  onClose,
}: FolderStepProps): React.JSX.Element {
  const router = useRouter();
  const createMutation = useCreateFolderMutation(workspaceId);
  const isLocked = createMutation.isPending;
  React.useEffect(() => onBusyChange(isLocked), [isLocked, onBusyChange]);

  const form = useForm<CreateFolderFormValues>({
    resolver: zodResolver(createFolderSchema),
    defaultValues: { name: "", description: "" },
  });

  function onSubmit(values: CreateFolderFormValues) {
    if (isLocked) return;
    createMutation.mutate(
      {
        name: values.name,
        description: values.description || undefined,
        parentId: parent?.id,
      },
      {
        onSuccess: (folder) => {
          onClose();
          router.push(`/folders/${folder.id}`);
        },
      }
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Website Redesign"
                    autoFocus
                    disabled={isLocked}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Descrição (opcional)</FormLabel>
                <FormControl>
                  <Textarea
                    rows={3}
                    placeholder="Do que se trata esta pasta?"
                    disabled={isLocked}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <DialogFooter className="mx-0 mb-0 px-6 py-4">
          {onBack ? (
            <Button
              type="button"
              variant="ghost"
              className="sm:mr-auto"
              disabled={isLocked}
              onClick={onBack}
            >
              Voltar
            </Button>
          ) : null}
          <Button type="button" variant="outline" disabled={isLocked} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isLocked} loading={isLocked}>
            {parent ? "Criar subpasta" : "Criar pasta"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
