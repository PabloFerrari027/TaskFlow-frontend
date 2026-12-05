"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { folderFieldRows, type FieldRow } from "@/lib/field-roles";
import { Button } from "@/components/ui/button";
import {
  useFolderFieldRoles,
  useItemCustomFieldValuesQuery,
  useSetItemCustomFieldValueMutation,
} from "@/features/custom-fields/hooks/use-custom-fields";
import { ItemCustomFieldValueInput } from "@/features/custom-fields/components/item-custom-field-value-input";
import { ItemStatusSelect } from "@/features/items/components/item-status-select";
import { ItemPrioritySelect } from "@/features/items/components/item-priority-select";
import { ItemDueDateInput } from "@/features/items/components/item-due-date-input";
import { ItemAssigneesField } from "@/features/items/components/item-assignees-field";
import { ParticipantsSection } from "@/features/items/components/participants-section";
import {
  ItemEstimateField,
  ItemMilestoneField,
  ItemStartDateField,
  ItemStoryPointsField,
} from "@/features/items/components/item-planning-fields";
import { getErrorMessage } from "@/lib/errors";
import type { Item } from "@/types/item";

/** One "label → value" line of the properties list (Notion/Linear style). */
function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 py-1.5 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="min-w-0 max-w-sm">{children}</div>
    </div>
  );
}

// One list with the folder's fields (roles + common ones), in the folder's
// order and with the folder's names. A role that was taken out of the folder
// has an archived definition and simply doesn't show up here.
export function ItemFieldsList({ folderId, item }: { folderId: string; item: Item }) {
  const { fields, isLoading, isError, error, refetch, hasRole } = useFolderFieldRoles(folderId);
  const valuesQuery = useItemCustomFieldValuesQuery(item.id);
  const setValueMutation = useSetItemCustomFieldValueMutation(item.id);

  if (isLoading) {
    return (
      <div className="space-y-2 border-y py-3" data-tour="item-fields">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  }

  function renderEditor(row: FieldRow): React.ReactNode {
    const { definition } = row;
    switch (row.role) {
      case "STATUS":
        return <ItemStatusSelect item={item} />;
      case "DUE_DATE":
        return (
          <ItemDueDateInput
            itemId={item.id}
            dueDate={item.dueDate}
            dueDateHasTime={item.dueDateHasTime}
            label={row.label}
          />
        );
      case "ASSIGNEE":
        return (
          <ItemAssigneesField
            folderId={folderId}
            itemId={item.id}
            assigneeIds={item.assigneeIds ?? (item.assigneeId ? [item.assigneeId] : [])}
          />
        );
      case "PRIORITY":
        return (
          <ItemPrioritySelect
            itemId={item.id}
            folderId={folderId}
            priority={item.priority}
            label={row.label}
          />
        );
      case "PARTICIPANTS":
        return (
          <ParticipantsSection
            folderId={folderId}
            itemId={item.id}
            participantIds={item.participantIds}
            showTitle={false}
          />
        );
      case "START_DATE":
        return (
          <ItemStartDateField item={item} maxDate={hasRole("DUE_DATE") ? item.dueDate : null} />
        );
      case "MILESTONE":
        return <ItemMilestoneField item={item} label={row.label} />;
      case "ESTIMATE":
        return <ItemEstimateField key={item.estimateMinutes} item={item} label={row.label} />;
      case "STORY_POINTS":
        return <ItemStoryPointsField key={item.storyPoints} item={item} label={row.label} />;
      default: {
        if (!definition) return null;
        if (valuesQuery.isLoading) return <Skeleton className="h-8 w-full" />;
        // Sem os valores reais, abrir o campo vazio convidaria a gravar por cima.
        if (valuesQuery.isError) {
          return (
            <p className="text-xs text-muted-foreground">
              Não foi possível carregar o valor.{" "}
              <button type="button" className="underline" onClick={() => valuesQuery.refetch()}>
                Tentar de novo
              </button>
            </p>
          );
        }
        const existing = valuesQuery.data?.find((v) => v.fieldDefinitionId === definition.id);
        return (
          <ItemCustomFieldValueInput
            key={`${item.id}-${definition.id}`}
            folderId={folderId}
            definition={definition}
            value={existing?.value ?? null}
            isSaving={setValueMutation.isPending}
            onSave={(value) =>
              setValueMutation.mutate({ definitionId: definition.id, payload: { value } })
            }
          />
        );
      }
    }
  }

  return (
    <div data-tour="item-fields">
      {isError ? (
        <div className="flex items-center justify-between gap-3 py-2 text-sm text-muted-foreground">
          <span>Não foi possível carregar os nomes dos campos. {getErrorMessage(error)}</span>
          <Button size="sm" variant="ghost" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : null}
      <div className="divide-y border-y">
        {folderFieldRows(fields).map((row) => (
          <PropertyRow key={row.key} label={row.label}>
            {renderEditor(row)}
          </PropertyRow>
        ))}
      </div>
    </div>
  );
}
