"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { WORKSPACE_NAME_MAX_LENGTH } from "@/features/workspaces/lib/workspace-limits";
import { workspaceNameSchema, type WorkspaceNameFormValues } from "@/features/workspaces/schemas";
import { useCreateWorkspaceMutation } from "@/features/workspaces/hooks/use-workspaces";
import { useFinishWorkspaceCreation } from "@/features/workspaces/components/create-workspace/use-finish-workspace-creation";
import { getErrorMessage } from "@/lib/errors";
import type { Workspace } from "@/types/workspace";

/** "Começar do zero": an empty workspace, only the name is asked. */
export function WorkspaceFromScratchStep({
  onBack,
  onBusyChange,
  onClose,
}: CreationStepProps): React.JSX.Element {
  const createMutation = useCreateWorkspaceMutation({ deferListRefresh: true });
  const finish = useFinishWorkspaceCreation(onClose);
  // Set once the workspace exists: from here on, any outcome ends in it.
  const [created, setCreated] = React.useState<Workspace | null>(null);

  const form = useForm<WorkspaceNameFormValues>({
    resolver: zodResolver(workspaceNameSchema),
    defaultValues: { name: "" },
  });

  const busy = createMutation.isPending || created !== null;
  React.useEffect(() => onBusyChange(busy), [busy, onBusyChange]);

  function onSubmit(values: WorkspaceNameFormValues) {
    if (busy) return;
    createMutation.mutate(values, {
      onSuccess: (workspace) => {
        setCreated(workspace);
        toast.success("Espaço criado.");
        void finish(workspace.id);
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });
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
                <FormLabel>Nome do espaço</FormLabel>
                <FormControl>
                  <Input placeholder="Marketing Team" maxLength={WORKSPACE_NAME_MAX_LENGTH} autoFocus disabled={busy} {...field} />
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
              disabled={busy}
              onClick={onBack}
            >
              Voltar
            </Button>
          ) : null}
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={busy} loading={busy}>
            Criar espaço
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
