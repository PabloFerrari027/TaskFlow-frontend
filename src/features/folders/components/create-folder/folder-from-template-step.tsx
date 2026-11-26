"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { shouldAutofillName } from "@/features/creation/lib/autofill-name";
import {
  createFolderSchema,
  type CreateFolderFormValues,
} from "@/features/folders/schemas";
import type { FolderStepProps } from "@/features/folders/components/create-folder/folder-from-scratch-step";
import { useCurrentWorkspace } from "@/features/workspaces/context/current-workspace-context";
import {
  useInstantiateFolderTemplateMutation,
  useFolderTemplateQuery,
  useFolderTemplatesQuery,
  useWorkspaceFolderTemplatesQuery,
} from "@/features/folder-templates/hooks/use-folder-templates";
import { useInstantiationRunner } from "@/features/folder-templates/hooks/use-instantiation-runner";
import {
  InstantiationProgress,
  TemplateChoicesFields,
  hasTemplateQuestions,
  initialTemplateChoices,
  missingTemplateChoices,
  toChoicesRequest,
  type TemplateChoicesValue,
} from "@/features/folder-templates/components/template-choices-fields";
import {
  TEMPLATE_SUGGESTION_COUNT,
  TemplateSuggestions,
} from "@/features/folder-templates/components/template-suggestions";
import { getCategoryInfo } from "@/features/folder-templates/lib/categories";
import { formatTemplateCounts } from "@/features/folder-templates/lib/template-labels";
import type { FolderTemplateSummary } from "@/types/folder-template";

/**
 * "Usar um modelo": first the template gallery (with a search), then the
 * name and what the chosen template asks. Instantiates it as a folder, or as
 * a sub-folder of `parent`.
 */
export function FolderFromTemplateStep({
  workspaceId,
  parent,
  onBack,
  onBusyChange,
  onClose,
}: FolderStepProps): React.JSX.Element {
  const router = useRouter();
  const { workspace } = useCurrentWorkspace();
  const instantiateMutation = useInstantiateFolderTemplateMutation(workspaceId);
  const [search, setSearch] = React.useState("");
  // Same keys as the suggestions' default lists: only reads their state, no
  // extra request. The suggestions render nothing when both come back empty.
  const workspaceCatalog = useWorkspaceFolderTemplatesQuery(workspaceId);
  const systemCatalog = useFolderTemplatesQuery({ page: 1, limit: TEMPLATE_SUGGESTION_COUNT });
  const catalogSettled = !workspaceCatalog.isLoading && !systemCatalog.isLoading;
  const catalogEmpty =
    catalogSettled &&
    (workspaceCatalog.data?.length ?? 0) === 0 &&
    (systemCatalog.data?.data.length ?? 0) === 0;
  const catalogFailed = catalogEmpty && (workspaceCatalog.isError || systemCatalog.isError);
  const [template, setTemplate] = React.useState<FolderTemplateSummary | null>(null);
  // The list has no `preview`: what the template asks comes from its detail.
  const detailQuery = useFolderTemplateQuery(template?.id);
  const questions = template && detailQuery.data?.id === template.id ? detailQuery.data.preview : null;
  const [choices, setChoices] = React.useState<TemplateChoicesValue | null>(null);
  const [choicesError, setChoicesError] = React.useState<string | null>(null);
  const runner = useInstantiationRunner(workspaceId, (folderId) => {
    onClose();
    router.push(`/folders/${folderId}/items`);
  });

  // Last name filled in from a pick, to tell it apart from one the user typed.
  const autofilledName = React.useRef<string | null>(null);

  const form = useForm<CreateFolderFormValues>({
    resolver: zodResolver(createFolderSchema),
    defaultValues: { name: "", description: "" },
  });

  // Stays locked while the queued run goes, until the navigation replaces
  // the page: a second submit would create a second folder.
  const isLocked = instantiateMutation.isPending || runner.isRunning;
  const currentChoices = questions ? (choices ?? initialTemplateChoices(questions)) : null;

  React.useEffect(() => onBusyChange(isLocked), [isLocked, onBusyChange]);

  function selectTemplate(next: FolderTemplateSummary) {
    // Only fill the name when the user hasn't typed one, or it is still the
    // one filled from an earlier template (the gallery shows after "Trocar modelo").
    if (shouldAutofillName(form.getValues("name"), autofilledName.current)) {
      form.setValue("name", next.name, { shouldValidate: form.formState.isSubmitted });
      autofilledName.current = next.name;
    }
    setTemplate(next);
    setChoices(null);
    setChoicesError(null);
  }

  function onSubmit(values: CreateFolderFormValues) {
    if (isLocked) return;
    if (!template) return;

    // Still loading what the template asks.
    if (!questions || !currentChoices) return;
    const missing = missingTemplateChoices(questions, currentChoices);
    if (missing.length > 0) {
      setChoicesError(`Preencha: ${missing.join(", ")}.`);
      return;
    }
    setChoicesError(null);
    instantiateMutation.mutate(
      {
        templateId: template.id,
        input: {
          ...toChoicesRequest(questions, currentChoices),
          name: values.name.trim(),
          parentFolderId: parent?.id,
        },
      },
      { onSuccess: runner.follow }
    );
  }

  const category = template ? getCategoryInfo(template.category) : null;
  // With a template chosen, "Voltar" returns to the gallery; otherwise to step 0.
  const back = template ? () => setTemplate(null) : onBack;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {template && category ? (
            <>
              <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 animate-in fade-in-0 slide-in-from-top-1">
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-lg"
                >
                  {category.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">Usando “{template.name}”</p>
                  <p className="text-xs text-muted-foreground">
                    Já vem com {formatTemplateCounts(template)}.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isLocked}
                  onClick={() => setTemplate(null)}
                >
                  Trocar modelo
                </Button>
              </div>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da pasta</FormLabel>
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

              {workspace && currentChoices && questions && hasTemplateQuestions(questions) ? (
                <TemplateChoicesFields
                  questions={questions}
                  value={currentChoices}
                  onChange={setChoices}
                  members={workspace.members}
                  disabled={isLocked}
                />
              ) : !questions ? (
                <TemplateChoicesFields
                  questions={{}}
                  value={initialTemplateChoices({})}
                  onChange={() => {}}
                  members={[]}
                  isLoading
                />
              ) : null}
              {choicesError ? <p className="text-sm text-destructive">{choicesError}</p> : null}
              {runner.isRunning ? (
                <InstantiationProgress
                  done={runner.instantiation?.progressDone ?? 0}
                  total={runner.instantiation?.progressTotal ?? 0}
                />
              ) : null}
            </>
          ) : catalogFailed ? (
            <ErrorState
              title="Não foi possível carregar os modelos"
              error={systemCatalog.error ?? workspaceCatalog.error}
              onRetry={() => {
                if (systemCatalog.isError) void systemCatalog.refetch();
                if (workspaceCatalog.isError) void workspaceCatalog.refetch();
              }}
            />
          ) : catalogEmpty ? (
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
            <>
              <div className="space-y-2">
                <Label htmlFor="folder-template-search">Buscar modelo</Label>
                <Input
                  id="folder-template-search"
                  placeholder="Ex.: Marketing, Vendas, Projeto"
                  autoFocus
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  // Enter here searches; it must not submit the (hidden) name form.
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                />
              </div>
              <TemplateSuggestions
                workspaceId={workspaceId}
                query={search}
                selectedId={null}
                onSelect={selectTemplate}
                onNavigate={onClose}
              />
            </>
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
            disabled={isLocked || template === null || !questions}
            loading={isLocked}
          >
            {isLocked ? "Criando pasta…" : "Criar a partir do modelo"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
