"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  EyeOff,
  ListTree,
  Minimize2,
  Pencil,
  PenLine,
  Plus,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { RoleGate } from "@/components/shared/role-gate";
import {
  useCustomFieldsQuery,
  useReorderCustomFieldsMutation,
  useUnarchiveCustomFieldMutation,
} from "@/features/custom-fields/hooks/use-custom-fields";
import { RemoveFieldDialog } from "@/features/custom-fields/components/remove-field-dialog";
import { CUSTOM_FIELD_TYPE_LABEL } from "@/features/custom-fields/schemas";
import { CreateCustomFieldDialog } from "@/features/custom-fields/components/create-custom-field-dialog";
import { EditOptionsDialog } from "@/features/custom-fields/components/edit-options-dialog";
import { RenameFieldDialog } from "@/features/custom-fields/components/rename-field-dialog";
import { RestrictFieldDialog } from "@/features/custom-fields/components/restrict-field-dialog";
import { OptionChip } from "@/features/custom-fields/components/option-chip";
import { getOptionColor } from "@/features/custom-fields/lib/option-colors";
import { activeFolderFields, folderFields, reorderIds } from "@/lib/field-roles";
import type { CustomFieldDefinition, FieldRole } from "@/types/custom-field";

const SELECT_TYPES = ["SINGLE_SELECT", "MULTI_SELECT"];

// Só nesta tela o STATUS aparece como etapa do fluxo.
function typeLabel(type: CustomFieldDefinition["type"]) {
  return type === "STATUS" ? "Etapa (fluxo)" : CUSTOM_FIELD_TYPE_LABEL[type];
}

// Dica discreta do que cada papel alimenta no produto.
const ROLE_HINT: Record<FieldRole, string> = {
  STATUS: "Usado no fluxo de etapas, no quadro e nos filtros por etapa.",
  DUE_DATE: "Usado em avisos de prazo, agenda e calendário.",
  START_DATE: "Usado na linha do tempo e no cálculo de duração.",
  ASSIGNEE: "Usado em atribuições, notificações e filtros por responsável.",
  PARTICIPANTS: "Usado para acompanhar quem participa do item.",
  PRIORITY: "Usado para ordenar e filtrar por urgência.",
  MILESTONE: "Usado para marcar marcos nos itens.",
  ESTIMATE: "Usado em relatórios de esforço e carga de trabalho.",
  STORY_POINTS: "Usado em planejamento e velocidade das iterações.",
};

// Opções editáveis: comuns de seleção e a PRIORITY (outros papéis têm opções fixas no servidor).
function canEditOptions(definition: CustomFieldDefinition) {
  if (definition.role == null) return SELECT_TYPES.includes(definition.type);
  return definition.role === "PRIORITY";
}

export function CustomFieldsList({
  folderId,
  canManage,
}: {
  folderId: string;
  canManage: boolean;
}) {
  const fieldsQuery = useCustomFieldsQuery(folderId);
  const reorderMutation = useReorderCustomFieldsMutation(folderId);
  const unarchiveMutation = useUnarchiveCustomFieldMutation(folderId);
  const allDefinitions = fieldsQuery.data;
  const fields = React.useMemo(() => activeFolderFields(allDefinitions ?? []), [allDefinitions]);
  const removedFields = React.useMemo(
    () => folderFields(allDefinitions ?? []).filter((definition) => definition.archived),
    [allDefinitions]
  );
  const [removingField, setRemovingField] = React.useState<CustomFieldDefinition | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingField, setEditingField] = React.useState<CustomFieldDefinition | null>(null);
  const [renamingField, setRenamingField] = React.useState<CustomFieldDefinition | null>(null);
  const [restrictingField, setRestrictingField] = React.useState<CustomFieldDefinition | null>(
    null
  );

  return (
    <div className="space-y-4">
      <RoleGate allowed={canManage}>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus /> Novo campo
          </Button>
        </div>
      </RoleGate>

      {fieldsQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : fieldsQuery.isError ? (
        <ErrorState error={fieldsQuery.error} onRetry={() => fieldsQuery.refetch()} />
      ) : fields.length === 0 ? (
        <EmptyState
          icon={<SlidersHorizontal className="size-6" />}
          title="Nenhum campo na pasta"
          description="Crie campos como Cliente ou Valor para guardar mais informações em cada item."
          action={
            <RoleGate allowed={canManage}>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus /> Novo campo
              </Button>
            </RoleGate>
          }
        />
      ) : (
        <div className="space-y-2">
          {fields.map((definition, index) => (
            <Card key={definition.id} className="flex-row items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{definition.name}</span>
                  <Badge variant="secondary">{typeLabel(definition.type)}</Badge>
                </div>
                {definition.role ? (
                  <p className="mt-1 text-xs text-muted-foreground">{ROLE_HINT[definition.role]}</p>
                ) : null}
                {definition.options && definition.options.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <ListTree className="size-3.5 shrink-0 text-muted-foreground" />
                    {definition.options.map((option) => (
                      <OptionChip
                        key={option}
                        label={option}
                        color={getOptionColor(definition, option)}
                      />
                    ))}
                  </div>
                ) : null}
              </div>

              {canManage ? (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Mover para cima ${definition.name}`}
                    title="Mover para cima"
                    disabled={index === 0 || reorderMutation.isPending}
                    onClick={() =>
                      reorderMutation.mutate(reorderIds(allDefinitions ?? [], definition.id, "up"))
                    }
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Mover para baixo ${definition.name}`}
                    title="Mover para baixo"
                    disabled={index === fields.length - 1 || reorderMutation.isPending}
                    onClick={() =>
                      reorderMutation.mutate(reorderIds(allDefinitions ?? [], definition.id, "down"))
                    }
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Renomear campo ${definition.name}`}
                    title="Renomear campo"
                    onClick={() => setRenamingField(definition)}
                  >
                    <PenLine />
                  </Button>
                  {canEditOptions(definition) ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar opções e cores ${definition.name}`}
                      title="Editar opções e cores"
                      onClick={() => setEditingField(definition)}
                    >
                      <Pencil />
                    </Button>
                  ) : null}
                  {definition.role == null ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Deixar só em um item ${definition.name}`}
                      title="Deixar só em um item"
                      onClick={() => setRestrictingField(definition)}
                    >
                      <Minimize2 />
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Tirar da pasta ${definition.name}`}
                    title="Tirar da pasta"
                    onClick={() => setRemovingField(definition)}
                  >
                    <EyeOff className="text-destructive" />
                  </Button>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      {removedFields.length > 0 ? (
        <section className="space-y-2 pt-2">
          <h3 className="text-sm font-medium text-foreground">Campos tirados da pasta</h3>
          <p className="text-xs text-muted-foreground">
            Os valores continuam guardados. Ao devolver um campo, automações pausadas e filtros
            limpos por causa dele não voltam sozinhos.
          </p>
          {removedFields.map((definition) => (
            <Card key={definition.id} className="flex-row items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-medium text-muted-foreground">{definition.name}</span>
                <Badge variant="outline">{typeLabel(definition.type)}</Badge>
              </div>
              {canManage ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={unarchiveMutation.isPending}
                  onClick={() => unarchiveMutation.mutate(definition.id)}
                >
                  <Undo2 /> Devolver
                </Button>
              ) : null}
            </Card>
          ))}
        </section>
      ) : null}

      {removingField ? (
        <RemoveFieldDialog
          key={removingField.id}
          folderId={folderId}
          definition={removingField}
          open={Boolean(removingField)}
          onOpenChange={(open) => !open && setRemovingField(null)}
        />
      ) : null}

      <CreateCustomFieldDialog folderId={folderId} open={createOpen} onOpenChange={setCreateOpen} />
      {renamingField ? (
        <RenameFieldDialog
          key={renamingField.id}
          folderId={folderId}
          definition={renamingField}
          open={Boolean(renamingField)}
          onOpenChange={(open) => !open && setRenamingField(null)}
        />
      ) : null}
      {restrictingField ? (
        <RestrictFieldDialog
          key={restrictingField.id}
          folderId={folderId}
          definition={restrictingField}
          open={Boolean(restrictingField)}
          onOpenChange={(open) => !open && setRestrictingField(null)}
        />
      ) : null}
      {editingField ? (
        <EditOptionsDialog
          key={editingField.id}
          folderId={folderId}
          definition={editingField}
          lockLength={editingField.role === "PRIORITY"}
          open={Boolean(editingField)}
          onOpenChange={(open) => !open && setEditingField(null)}
        />
      ) : null}
    </div>
  );
}
