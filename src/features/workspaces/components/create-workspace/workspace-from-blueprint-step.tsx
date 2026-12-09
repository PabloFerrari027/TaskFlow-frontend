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
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { shouldAutofillName } from "@/features/creation/lib/autofill-name";
import type { CreationStepProps } from "@/features/creation/components/creation-step-props";
import { InstantiationProgress } from "@/features/folder-templates/components/template-choices-fields";
import {
  BlueprintPicker,
  formatBlueprintCounts,
} from "@/features/workspace-blueprints/components/blueprint-picker";
import {
  BlueprintSetupFields,
  initialBlueprintSetup,
  missingBlueprintVariables,
  toApplyRequest,
  type BlueprintSetupValue,
} from "@/features/workspace-blueprints/components/blueprint-setup-fields";
import {
  useApplyWorkspaceBlueprintMutation,
  useBlueprintApplicationRunner,
  useWorkspaceBlueprintQuery,
  useWorkspaceBlueprintsQuery,
} from "@/features/workspace-blueprints/hooks/use-workspace-blueprints";
import { getAudienceInfo } from "@/features/workspace-blueprints/lib/audiences";
import { WORKSPACE_NAME_MAX_LENGTH } from "@/features/workspaces/lib/workspace-limits";
import { workspaceNameSchema, type WorkspaceNameFormValues } from "@/features/workspaces/schemas";
import { useCreateWorkspaceMutation } from "@/features/workspaces/hooks/use-workspaces";
import { useFinishWorkspaceCreation } from "@/features/workspaces/components/create-workspace/use-finish-workspace-creation";
import { getErrorMessage } from "@/lib/errors";
import type { Workspace } from "@/types/workspace";
import type { WorkspaceBlueprintSummary } from "@/types/workspace-blueprint";

/**
 * "Usar um modelo": first the blueprint gallery, then the name and what the
 * chosen blueprint asks. Creates the workspace and applies the blueprint.
 */
export function WorkspaceFromBlueprintStep({
  onBack,
  onBusyChange,
  onClose,
}: CreationStepProps): React.JSX.Element {
  const createMutation = useCreateWorkspaceMutation({ deferListRefresh: true });
  // Same key as the gallery's own query: only reads its state, no extra request.
  const catalogQuery = useWorkspaceBlueprintsQuery();
  const applyMutation = useApplyWorkspaceBlueprintMutation();
  const finish = useFinishWorkspaceCreation(onClose);
  const [blueprint, setBlueprint] = React.useState<WorkspaceBlueprintSummary | null>(null);
  // The gallery has no variables: what the blueprint asks comes from its detail.
  const detailQuery = useWorkspaceBlueprintQuery(blueprint?.key);
  const detail = blueprint && detailQuery.data?.key === blueprint.key ? detailQuery.data : undefined;
  const [setup, setSetup] = React.useState<BlueprintSetupValue | null>(null);
  const [setupError, setSetupError] = React.useState<string | null>(null);
  // Set once the workspace exists: from here on, any outcome ends in it.
  const [created, setCreated] = React.useState<Workspace | null>(null);

  const runner = useBlueprintApplicationRunner(
    (application) => {
      const count = application.result?.folders.length ?? 0;
      toast.success(
        count > 0
          ? `Espaço criado com ${count} ${count === 1 ? "pasta pronta" : "pastas prontas"}.`
          : "Espaço criado."
      );
      void finish(application.workspaceId, "/folders");
    },
    // The blueprint left nothing behind, but the workspace exists.
    () => {
      if (created) void finish(created.id);
    }
  );

  // Last name filled in from a pick, to tell it apart from one the user typed.
  const autofilledName = React.useRef<string | null>(null);

  const form = useForm<WorkspaceNameFormValues>({
    resolver: zodResolver(workspaceNameSchema),
    defaultValues: { name: "" },
  });

  const isLocked =
    createMutation.isPending || applyMutation.isPending || runner.isRunning || created !== null;
  const currentSetup = detail ? (setup ?? initialBlueprintSetup(detail)) : null;

  React.useEffect(() => onBusyChange(isLocked), [isLocked, onBusyChange]);

  function selectBlueprint(next: WorkspaceBlueprintSummary) {
    // Only fill the name when the user hasn't typed one, or it is still the
    // one filled from an earlier blueprint (the gallery shows after "Trocar modelo").
    if (shouldAutofillName(form.getValues("name"), autofilledName.current)) {
      form.setValue("name", next.name, { shouldValidate: form.formState.isSubmitted });
      autofilledName.current = next.name;
    }
    setBlueprint(next);
    setSetup(null);
    setSetupError(null);
  }

  function onSubmit(values: WorkspaceNameFormValues) {
    if (isLocked) return;
    if (!blueprint) return;

    // Still loading what the blueprint asks.
    if (!detail || !currentSetup) return;
    const missing = missingBlueprintVariables(detail, currentSetup);
    if (missing.length > 0) {
      setSetupError(`Preencha: ${missing.join(", ")}.`);
      return;
    }
    setSetupError(null);
    const chosen = { key: blueprint.key, setup: currentSetup };

    createMutation.mutate(values, {
      onSuccess: (workspace) => {
        setCreated(workspace);
        applyMutation.mutate(
          { workspaceId: workspace.id, key: chosen.key, input: toApplyRequest(chosen.setup) },
          {
            onSuccess: runner.follow,
            // The hook already said why; the workspace itself was created.
            onError: () => void finish(workspace.id),
          }
        );
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  const audience = blueprint ? getAudienceInfo(blueprint.audience) : null;
  // With a blueprint chosen, "Voltar" returns to the gallery; otherwise to step 0.
  const back = blueprint ? () => setBlueprint(null) : onBack;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {blueprint && audience ? (
            <>
              <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 animate-in fade-in-0 slide-in-from-top-1">
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-lg"
                >
                  {audience.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">Usando “{blueprint.name}”</p>
                  <p className="text-xs text-muted-foreground">
                    Já vem com {formatBlueprintCounts(blueprint)}.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isLocked}
                  onClick={() => setBlueprint(null)}
                >
                  Trocar modelo
                </Button>
              </div>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome do espaço</FormLabel>
                    <FormControl>
                      <Input placeholder="Marketing Team" maxLength={WORKSPACE_NAME_MAX_LENGTH} autoFocus disabled={isLocked} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {detailQuery.isError ? (
                <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} />
              ) : (
                <BlueprintSetupFields
                  blueprint={detail}
                  value={currentSetup}
                  onChange={setSetup}
                  disabled={isLocked}
                />
              )}
              {setupError ? <p className="text-sm text-destructive">{setupError}</p> : null}
              {runner.isRunning ? (
                <InstantiationProgress
                  done={runner.application?.progressDone ?? 0}
                  total={runner.application?.progressTotal ?? 0}
                  label="Montando o espaço…"
                />
              ) : null}
            </>
          ) : catalogQuery.isError ? (
            // The gallery renders nothing on error: say why and offer a retry.
            <ErrorState
              title="Não foi possível carregar os modelos"
              error={catalogQuery.error}
              onRetry={() => catalogQuery.refetch()}
            />
          ) : catalogQuery.data && catalogQuery.data.length === 0 ? (
            <EmptyState
              title="Nenhum modelo disponível agora."
              description="Você ainda pode começar do zero."
              action={
                onBack ? (
                  <Button type="button" variant="outline" onClick={onBack}>
                    Voltar
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <BlueprintPicker selectedKey={null} onSelect={selectBlueprint} disabled={isLocked} />
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 px-6 py-4">
          {back ? (
            <Button
              type="button"
              variant="ghost"
              className="sm:mr-auto"
              disabled={isLocked}
              onClick={back}
            >
              Voltar
            </Button>
          ) : null}
          <Button type="button" variant="outline" disabled={isLocked} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isLocked || blueprint === null || !detail}
            loading={isLocked}
          >
            {isLocked ? "Montando espaço…" : "Criar a partir do modelo"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
