"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useArchiveCustomFieldMutation,
  useFieldDependentsQuery,
} from "@/features/custom-fields/hooks/use-custom-fields";
import type { CustomFieldDefinition, FieldDependents } from "@/types/custom-field";

interface RemoveFieldDialogProps {
  folderId: string;
  definition: CustomFieldDefinition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function DependentGroup({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function hasDependents(dependents: FieldDependents) {
  return (
    dependents.automations.length > 0 ||
    dependents.savedViews.length > 0 ||
    dependents.recurrences.length > 0 ||
    dependents.intakeForms.length > 0 ||
    dependents.charts.length > 0
  );
}

export function RemoveFieldDialog({
  folderId,
  definition,
  open,
  onOpenChange,
}: RemoveFieldDialogProps) {
  const dependentsQuery = useFieldDependentsQuery(definition.id, open);
  const archiveMutation = useArchiveCustomFieldMutation(folderId);
  const dependents = dependentsQuery.data;

  function handleRemove() {
    archiveMutation.mutate(
      { definitionId: definition.id, confirm: true },
      { onSuccess: () => onOpenChange(false) }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tirar “{definition.name}” da pasta</DialogTitle>
          <DialogDescription>
            Os valores já preenchidos ficam guardados e voltam se o campo for devolvido à pasta.
          </DialogDescription>
        </DialogHeader>

        {dependentsQuery.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : dependentsQuery.isError ? (
          <div className="flex items-center gap-2">
            <p className="text-sm text-destructive">
              Não foi possível verificar o que usa este campo.
            </p>
            <Button variant="outline" size="sm" onClick={() => dependentsQuery.refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : definition.role && !dependents ? (
          <p className="text-sm text-muted-foreground">
            Precisa de conexão para ver o que depende deste campo.
          </p>
        ) : dependents && hasDependents(dependents) ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Isto também afeta:</p>
            <DependentGroup
              title="Automações"
              items={dependents.automations.map(
                (automation) =>
                  `${automation.name}${automation.willPause ? " — será pausada" : ""}`
              )}
            />
            <DependentGroup
              title="Visões salvas"
              items={dependents.savedViews.map((view) =>
                view.restricted ? "Uma visão que você não vê" : (view.name ?? "Visão sem nome")
              )}
            />
            <DependentGroup
              title="Recorrências"
              items={dependents.recurrences.map((recurrence) => recurrence.title)}
            />
            <DependentGroup
              title="Formulários"
              items={dependents.intakeForms.map((form) => form.name)}
            />
            <DependentGroup
              title="Gráficos"
              items={dependents.charts.map((chart) =>
                chart.restricted
                  ? "Um gráfico que você não vê"
                  : `${chart.name ?? "Gráfico sem nome"}${chart.pageName ? ` (${chart.pageName})` : ""}`
              )}
            />
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleRemove}
            disabled={
              dependentsQuery.isLoading ||
              dependentsQuery.isError ||
              Boolean(definition.role && !dependents) ||
              archiveMutation.isPending
            }
            loading={archiveMutation.isPending}
          >
            Tirar campo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
