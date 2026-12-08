"use client";

import type * as React from "react";
import { CheckSquare, Clock, Diamond } from "lucide-react";
import { MemberAvatar } from "@/components/shared/member-avatar";
import {
  ITEM_STATUS_LABEL,
  ItemDueDateBadge,
  ItemPriorityBadge,
} from "@/components/shared/status-badge";
import { OptionChip } from "@/features/custom-fields/components/option-chip";
import { formatCustomFieldValue } from "@/features/custom-fields/lib/format-custom-field-value";
import { getOptionColor } from "@/features/custom-fields/lib/option-colors";
import { WorkflowStatusBadge } from "@/features/items/components/workflow-status-badge";
import {
  resolveItemStatus,
  STATUS_CATEGORIES,
  useFolderStatusesQuery,
} from "@/features/items/hooks/use-workflow-statuses";
import { priorityLabel } from "@/lib/field-roles";
import { formatMinutes } from "@/lib/format";
import type { CardField } from "@/lib/item-card-fields";
import type { Item, ItemPriority, ItemStatus } from "@/types/item";

const MAX_AVATARS = 3;

function isCategory(value: unknown): value is ItemStatus {
  return STATUS_CATEGORIES.includes(value as ItemStatus);
}

/** Etapa só para leitura: o mesmo selo do `ItemStatusSelect asBadge`, sem o select. */
function StatusValue({
  folderId,
  value,
  category,
}: {
  folderId: string;
  value: unknown;
  category?: ItemStatus;
}) {
  const statuses = useFolderStatusesQuery(folderId).data;
  // O valor é o `statusId` (etapa própria) ou a categoria (etapa padrão).
  const byId = statuses?.find((status) => status.id === value);
  const fallbackCategory = isCategory(value) ? value : category;
  const current =
    byId ??
    (fallbackCategory
      ? resolveItemStatus(statuses, { status: fallbackCategory, statusId: null })
      : undefined);
  const shownCategory = current?.category ?? fallbackCategory;
  if (!shownCategory) return null;
  return (
    <WorkflowStatusBadge
      name={current?.name ?? ITEM_STATUS_LABEL[shownCategory]}
      color={current?.color ?? null}
      category={shownCategory}
    />
  );
}

function PeopleValue({ userIds }: { userIds: string[] }) {
  return (
    <div className="flex items-center -space-x-1.5">
      {userIds.slice(0, MAX_AVATARS).map((userId) => (
        <MemberAvatar key={userId} userId={userId} className="size-6 ring-2 ring-background" />
      ))}
      {userIds.length > MAX_AVATARS ? (
        <span className="pl-2.5 text-xs text-muted-foreground">
          +{userIds.length - MAX_AVATARS}
        </span>
      ) : null}
    </div>
  );
}

function TextValue({ children }: { children: React.ReactNode }) {
  return <span className="block truncate text-xs text-foreground">{children}</span>;
}

/**
 * Valor de um campo da ficha, só para leitura (cartão e lista). `item` é
 * opcional: dá a categoria da etapa antes de as etapas carregarem e diz se o
 * prazo tem horário.
 */
export function ItemFieldValue({
  field,
  folderId,
  item,
}: {
  field: CardField;
  folderId: string;
  item?: Pick<Item, "status" | "dueDateHasTime">;
}) {
  const { value, definition } = field;

  switch (field.role) {
    case "STATUS":
      return <StatusValue folderId={folderId} value={value} category={item?.status} />;
    case "DUE_DATE":
      return typeof value === "string" ? (
        <ItemDueDateBadge dueDate={value} hasTime={item?.dueDateHasTime ?? false} />
      ) : null;
    case "START_DATE":
      return <TextValue>{formatCustomFieldValue(value, "DATE")}</TextValue>;
    case "ASSIGNEE":
    case "PARTICIPANTS":
      return Array.isArray(value) ? <PeopleValue userIds={value as string[]} /> : null;
    case "PRIORITY":
      return (
        <ItemPriorityBadge
          priority={value as ItemPriority}
          label={priorityLabel(definition, value as ItemPriority)}
        />
      );
    case "MILESTONE":
      return value === true ? (
        <span className="inline-flex items-center gap-1 text-xs text-primary">
          <Diamond className="size-3" /> Sim
        </span>
      ) : null;
    case "ESTIMATE":
      return typeof value === "number" ? (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3" /> {formatMinutes(value)}
        </span>
      ) : null;
  }

  switch (definition?.type) {
    case "PEOPLE":
      return Array.isArray(value) ? <PeopleValue userIds={value as string[]} /> : null;
    case "SINGLE_SELECT":
      return typeof value === "string" ? (
        <OptionChip label={value} color={getOptionColor(definition, value)} />
      ) : null;
    case "MULTI_SELECT":
      return Array.isArray(value) ? (
        <div className="flex flex-wrap gap-1">
          {(value as string[]).map((option) => (
            <OptionChip key={option} label={option} color={getOptionColor(definition, option)} />
          ))}
        </div>
      ) : null;
    case "CHECKBOX":
      return value === true ? (
        <span className="inline-flex items-center gap-1 text-xs text-foreground">
          <CheckSquare className="size-3 text-primary" /> Sim
        </span>
      ) : null;
  }

  return <TextValue>{formatCustomFieldValue(value, definition?.type)}</TextValue>;
}
